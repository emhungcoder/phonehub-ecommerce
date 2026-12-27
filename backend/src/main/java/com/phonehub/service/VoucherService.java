package com.phonehub.service;

import com.phonehub.dto.AdminVoucherDto;
import com.phonehub.dto.VoucherDto;
import com.phonehub.dto.VoucherRequest;
import com.phonehub.dto.VoucherValidationResponse;
import com.phonehub.entity.MembershipTier;
import com.phonehub.entity.OrderStatus;
import com.phonehub.entity.User;
import com.phonehub.entity.Voucher;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.VoucherRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class VoucherService {

    private final VoucherRepository voucherRepository;
    private final UserService userService;
    private final ActivityLogService activityLogService;
    private final OrderRepository orderRepository;

    public VoucherService(VoucherRepository voucherRepository, UserService userService) {
        this(voucherRepository, userService, null, null);
    }

    public VoucherService(
            VoucherRepository voucherRepository,
            UserService userService,
            ActivityLogService activityLogService
    ) {
        this(voucherRepository, userService, activityLogService, null);
    }

    @Autowired
    public VoucherService(
            VoucherRepository voucherRepository,
            UserService userService,
            ActivityLogService activityLogService,
            OrderRepository orderRepository
    ) {
        this.voucherRepository = voucherRepository;
        this.userService = userService;
        this.activityLogService = activityLogService;
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public List<VoucherDto> getActiveVouchers() {
        return getActiveVouchers(null);
    }

    @Transactional(readOnly = true)
    public List<VoucherDto> getActiveVouchers(String userEmail) {
        Set<String> usedCodes = Set.of();
        if (userEmail != null && !userEmail.isBlank() && orderRepository != null) {
            try {
                User user = userService.getEntityByEmail(userEmail);
                usedCodes = orderRepository.findUsedVoucherCodesByUserIdExcludingStatus(
                        user.getId(), OrderStatus.CANCELLED);
            } catch (Exception ignored) {
                usedCodes = Set.of();
            }
        }
        final Set<String> usedSet = usedCodes;
        return voucherRepository.findByActiveTrueAndExpiresAtAfterOrderByDiscountValueDesc(LocalDateTime.now())
                .stream()
                .filter(v -> v.getUsedCount() < v.getUsageLimit())
                .map(v -> toDto(v, usedSet.contains(v.getCode().toUpperCase(Locale.ROOT))))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminVoucherDto> getAllAdminVouchers() {
        return voucherRepository.findAll().stream()
                .sorted(Comparator.comparing(Voucher::getId, Comparator.reverseOrder()))
                .map(this::toAdminDto)
                .toList();
    }

    @Transactional
    public AdminVoucherDto createVoucher(VoucherRequest req) {
        String code = req.getCode().trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", "");
        if (voucherRepository.findByCodeIgnoreCase(code).isPresent()) {
            throw new BadRequestException("Mã giảm giá '" + code + "' đã tồn tại");
        }
        validateDiscountRange(req);

        Voucher v = new Voucher();
        applyRequest(v, req, code);
        Voucher saved = voucherRepository.save(v);
        logActivity("MANAGE_VOUCHER", String.valueOf(saved.getId()),
                "Tạo mã giảm giá " + saved.getCode(), saved.getDescription());
        return toAdminDto(saved);
    }

    @Transactional
    public AdminVoucherDto updateVoucher(Long id, VoucherRequest req) {
        Voucher v = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã giảm giá #" + id));
        String code = req.getCode().trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", "");
        voucherRepository.findByCodeIgnoreCase(code)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new BadRequestException("Mã giảm giá '" + code + "' đã được dùng");
                });
        validateDiscountRange(req);

        applyRequest(v, req, code);
        Voucher saved = voucherRepository.save(v);
        logActivity("MANAGE_VOUCHER", String.valueOf(saved.getId()),
                "Cập nhật mã giảm giá " + saved.getCode(), saved.getDescription());
        return toAdminDto(saved);
    }

    @Transactional
    public AdminVoucherDto toggleActive(Long id) {
        Voucher v = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã giảm giá #" + id));
        v.setActive(!v.isActive());
        Voucher saved = voucherRepository.save(v);
        logActivity("MANAGE_VOUCHER", String.valueOf(saved.getId()),
                (saved.isActive() ? "Kích hoạt" : "Tạm khóa") + " mã giảm giá " + saved.getCode(), null);
        return toAdminDto(saved);
    }

    @Transactional
    public void deleteVoucher(Long id) {
        Voucher v = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã giảm giá #" + id));
        String code = v.getCode();
        voucherRepository.delete(v);
        logActivity("MANAGE_VOUCHER", String.valueOf(id), "Xóa mã giảm giá " + code, null);
    }

    @Transactional(readOnly = true)
    public VoucherValidationResponse validateVoucher(String code, BigDecimal subtotal, String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        try {
            Voucher voucher = findAndValidateOrThrow(code, subtotal, user);
            BigDecimal discount = computeDiscount(voucher, subtotal);
            return new VoucherValidationResponse(true, voucher.getCode(), "Áp dụng mã giảm giá thành công!", discount);
        } catch (BadRequestException ex) {
            return new VoucherValidationResponse(false, code, ex.getMessage(), BigDecimal.ZERO);
        }
    }

    public Voucher findAndValidateOrThrow(String code, BigDecimal subtotal, User user) {
        Voucher voucher = voucherRepository.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new BadRequestException("Mã giảm giá không tồn tại"));

        if (!voucher.isActive()) {
            throw new BadRequestException("Mã giảm giá hiện đã tạm khóa");
        }
        if (voucher.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("Mã giảm giá đã hết hạn sử dụng");
        }
        if (voucher.getUsedCount() >= voucher.getUsageLimit()) {
            throw new BadRequestException("Mã giảm giá đã hết lượt sử dụng");
        }
        if (subtotal.compareTo(voucher.getMinOrderAmount()) < 0) {
            throw new BadRequestException("Đơn hàng cần tối thiểu "
                    + String.format("%,d₫", voucher.getMinOrderAmount().longValue()) + " để dùng mã này");
        }

        MembershipTier userTier = user.getMembershipTier() != null ? user.getMembershipTier() : MembershipTier.MEMBER;
        if (userTier.getLevel() < voucher.getMinTier().getLevel()) {
            throw new BadRequestException("Mã này dành cho thành viên hạng "
                    + voucher.getMinTier().getDisplayName() + " trở lên");
        }

        if (orderRepository != null && user != null && user.getId() != null
                && orderRepository.existsByUserIdAndVoucherCodeIgnoreCaseAndStatusNot(
                        user.getId(), voucher.getCode(), OrderStatus.CANCELLED)) {
            throw new BadRequestException("Bạn đã sử dụng mã giảm giá '" + voucher.getCode()
                    + "' rồi. Mỗi tài khoản chỉ được dùng 1 lần cho mỗi mã.");
        }
        return voucher;
    }

    public BigDecimal computeDiscount(Voucher voucher, BigDecimal subtotal) {
        BigDecimal discount;
        if (voucher.getDiscountType() == Voucher.DiscountType.PERCENT) {
            discount = subtotal.multiply(voucher.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
            if (voucher.getMaxDiscountAmount() != null && discount.compareTo(voucher.getMaxDiscountAmount()) > 0) {
                discount = voucher.getMaxDiscountAmount();
            }
        } else {
            discount = voucher.getDiscountValue();
        }
        return discount.min(subtotal);
    }

    private void validateDiscountRange(VoucherRequest req) {
        if (req.getDiscountType() == Voucher.DiscountType.PERCENT
                && (req.getDiscountValue().compareTo(BigDecimal.ONE) < 0
                || req.getDiscountValue().compareTo(BigDecimal.valueOf(90)) > 0)) {
            throw new BadRequestException("Giảm theo phần trăm phải nằm trong khoảng 1% - 90%");
        }
    }

    private void applyRequest(Voucher v, VoucherRequest req, String code) {
        v.setCode(code);
        v.setDescription(req.getDescription().trim());
        v.setDiscountType(req.getDiscountType());
        v.setDiscountValue(req.getDiscountValue());
        v.setMinOrderAmount(req.getMinOrderAmount() != null ? req.getMinOrderAmount() : BigDecimal.ZERO);
        v.setMaxDiscountAmount(req.getDiscountType() == Voucher.DiscountType.PERCENT ? req.getMaxDiscountAmount() : null);
        v.setMinTier(req.getMinTier() != null ? req.getMinTier() : MembershipTier.MEMBER);
        v.setUsageLimit(req.getUsageLimit());
        v.setExpiresAt(req.getExpiresAt());
        v.setActive(req.isActive());
    }

    private void logActivity(String action, String targetId, String summary, String details) {
        if (activityLogService != null) {
            activityLogService.logCurrent(action, "VOUCHER", targetId, summary, details);
        }
    }

    public VoucherDto toDto(Voucher v) {
        return toDto(v, false);
    }

    public VoucherDto toDto(Voucher v, boolean usedByCurrentUser) {
        return new VoucherDto(
                v.getId(),
                v.getCode(),
                v.getDescription(),
                v.getDiscountType().name(),
                v.getDiscountValue(),
                v.getMinOrderAmount(),
                v.getMaxDiscountAmount(),
                v.getMinTier().name(),
                v.getUsageLimit(),
                v.getUsedCount(),
                v.getExpiresAt(),
                usedByCurrentUser
        );
    }

    public AdminVoucherDto toAdminDto(Voucher v) {
        return new AdminVoucherDto(
                v.getId(),
                v.getCode(),
                v.getDescription(),
                v.getDiscountType().name(),
                v.getDiscountValue(),
                v.getMinOrderAmount(),
                v.getMaxDiscountAmount(),
                v.getMinTier().name(),
                v.getUsageLimit(),
                v.getUsedCount(),
                v.isActive(),
                v.getExpiresAt() != null && v.getExpiresAt().isBefore(LocalDateTime.now()),
                v.getExpiresAt()
        );
    }
}
