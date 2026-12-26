package com.phonehub.service;

import com.phonehub.dto.VoucherDto;
import com.phonehub.dto.VoucherValidationResponse;
import com.phonehub.entity.MembershipTier;
import com.phonehub.entity.User;
import com.phonehub.entity.Voucher;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.VoucherRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class VoucherService {

    private final VoucherRepository voucherRepository;
    private final UserService userService;

    public VoucherService(VoucherRepository voucherRepository, UserService userService) {
        this.voucherRepository = voucherRepository;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<VoucherDto> getActiveVouchers() {
        return voucherRepository.findByActiveTrueAndExpiresAtAfterOrderByDiscountValueDesc(LocalDateTime.now())
                .stream()
                .filter(v -> v.getUsedCount() < v.getUsageLimit())
                .map(this::toDto)
                .toList();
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

        MembershipTier userTier = user.getMembershipTier() != null ? user.getMembershipTier() : MembershipTier.SILVER;
        if (userTier.getLevel() < voucher.getMinTier().getLevel()) {
            throw new BadRequestException("Mã này dành cho thành viên hạng "
                    + voucher.getMinTier().getDisplayName() + " trở lên");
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

    public VoucherDto toDto(Voucher v) {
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
                v.getExpiresAt()
        );
    }
}
