package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.Product;
import com.phonehub.entity.TradeInRequest;
import com.phonehub.entity.User;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.TradeInRequestRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Random;

@Service
public class TradeInService {

    private static final List<TradeInCatalogItemDto> CATALOG = List.of(
            new TradeInCatalogItemDto("Apple", "iPhone 15 Pro Max", BigDecimal.valueOf(21_500_000L), BigDecimal.valueOf(3_000_000L), List.of("256GB", "512GB", "1TB")),
            new TradeInCatalogItemDto("Apple", "iPhone 15 Pro", BigDecimal.valueOf(18_200_000L), BigDecimal.valueOf(3_000_000L), List.of("128GB", "256GB", "512GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 15", BigDecimal.valueOf(13_500_000L), BigDecimal.valueOf(2_500_000L), List.of("128GB", "256GB", "512GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 14 Pro Max", BigDecimal.valueOf(16_800_000L), BigDecimal.valueOf(2_500_000L), List.of("128GB", "256GB", "512GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 14 Pro", BigDecimal.valueOf(14_200_000L), BigDecimal.valueOf(2_500_000L), List.of("128GB", "256GB", "512GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 13 Pro Max", BigDecimal.valueOf(12_500_000L), BigDecimal.valueOf(2_000_000L), List.of("128GB", "256GB", "512GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 13", BigDecimal.valueOf(8_600_000L), BigDecimal.valueOf(2_000_000L), List.of("128GB", "256GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 12", BigDecimal.valueOf(6_200_000L), BigDecimal.valueOf(1_500_000L), List.of("64GB", "128GB", "256GB")),
            new TradeInCatalogItemDto("Apple", "iPhone 11", BigDecimal.valueOf(4_500_000L), BigDecimal.valueOf(1_500_000L), List.of("64GB", "128GB")),
            new TradeInCatalogItemDto("Samsung", "Galaxy S23 Ultra", BigDecimal.valueOf(15_200_000L), BigDecimal.valueOf(3_000_000L), List.of("256GB", "512GB", "1TB")),
            new TradeInCatalogItemDto("Samsung", "Galaxy Z Fold5", BigDecimal.valueOf(17_500_000L), BigDecimal.valueOf(3_000_000L), List.of("256GB", "512GB")),
            new TradeInCatalogItemDto("Samsung", "Galaxy S22 Ultra", BigDecimal.valueOf(10_500_000L), BigDecimal.valueOf(2_000_000L), List.of("128GB", "256GB", "512GB")),
            new TradeInCatalogItemDto("Xiaomi", "Xiaomi 13 Pro", BigDecimal.valueOf(9_800_000L), BigDecimal.valueOf(2_000_000L), List.of("256GB", "512GB")),
            new TradeInCatalogItemDto("OPPO", "OPPO Find X6 Pro", BigDecimal.valueOf(10_200_000L), BigDecimal.valueOf(2_000_000L), List.of("256GB", "512GB"))
    );

    private final TradeInRequestRepository tradeInRepository;
    private final ProductRepository productRepository;
    private final UserService userService;
    private final ActivityLogService activityLogService;
    private final ChatService chatService;
    private final Random random = new Random();

    public TradeInService(
            TradeInRequestRepository tradeInRepository,
            ProductRepository productRepository,
            UserService userService,
            ActivityLogService activityLogService,
            ChatService chatService
    ) {
        this.tradeInRepository = tradeInRepository;
        this.productRepository = productRepository;
        this.userService = userService;
        this.activityLogService = activityLogService;
        this.chatService = chatService;
    }

    public List<TradeInCatalogItemDto> getCatalog() {
        return CATALOG;
    }

    public TradeInEstimateResponse estimate(TradeInEstimateRequest req) {
        TradeInCatalogItemDto item = CATALOG.stream()
                .filter(c -> c.model().equalsIgnoreCase(req.getDeviceModel().trim()))
                .findFirst()
                .orElseThrow(() -> new BadRequestException("Dòng máy cũ chưa có trong danh mục định giá tự động"));

        double storageMult = switch (req.getStorage().trim().toUpperCase(Locale.ROOT)) {
            case "256GB" -> 1.08;
            case "512GB" -> 1.16;
            case "1TB" -> 1.24;
            default -> 1.0;
        };
        double batteryMult = switch (req.getBatteryHealth()) {
            case ABOVE_90 -> 1.0;
            case FROM_80_TO_89 -> 0.92;
            case BELOW_80 -> 0.82;
        };
        double appearanceMult = switch (req.getAppearanceCondition()) {
            case LIKE_NEW_99 -> 1.0;
            case LIGHT_SCRATCH -> 0.88;
            case DENTED_OR_CRACKED -> 0.68;
        };

        BigDecimal rawEstimated = item.baseValue()
                .multiply(BigDecimal.valueOf(storageMult))
                .multiply(BigDecimal.valueOf(batteryMult))
                .multiply(BigDecimal.valueOf(appearanceMult));
        BigDecimal estimated = roundTo100k(rawEstimated);

        Product target = null;
        BigDecimal upgradeBonus = BigDecimal.ZERO;
        BigDecimal balanceToPay = null;
        if (req.getTargetProductId() != null) {
            target = productRepository.findById(req.getTargetProductId()).orElse(null);
            if (target != null && target.getPrice() != null) {
                BigDecimal cap = roundTo100k(target.getPrice().multiply(BigDecimal.valueOf(0.10)));
                upgradeBonus = item.maxUpgradeBonus().min(cap);
                BigDecimal total = estimated.add(upgradeBonus);
                balanceToPay = target.getPrice().subtract(total).max(BigDecimal.ZERO);
            }
        }

        BigDecimal totalTradeIn = estimated.add(upgradeBonus);
        return new TradeInEstimateResponse(
                item.brand(),
                item.model(),
                req.getStorage().trim().toUpperCase(Locale.ROOT),
                item.baseValue(),
                estimated,
                upgradeBonus,
                totalTradeIn,
                target != null ? target.getId() : null,
                target != null ? target.getName() : null,
                target != null ? target.getPrice() : null,
                balanceToPay
        );
    }

    @Transactional
    public TradeInDto createRequest(String userEmail, CreateTradeInRequest req) {
        User user = userService.getEntityByEmail(userEmail);

        TradeInEstimateRequest estReq = new TradeInEstimateRequest();
        estReq.setDeviceModel(req.getDeviceModel());
        estReq.setStorage(req.getStorage());
        estReq.setBatteryHealth(req.getBatteryHealth());
        estReq.setAppearanceCondition(req.getAppearanceCondition());
        estReq.setTargetProductId(req.getTargetProductId());
        TradeInEstimateResponse est = estimate(estReq);

        TradeInRequest entity = new TradeInRequest();
        entity.setRequestCode("TI-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + "-" + (1000 + random.nextInt(9000)));
        entity.setUser(user);
        entity.setDeviceBrand(est.deviceBrand());
        entity.setDeviceModel(est.deviceModel());
        entity.setStorage(est.storage());
        entity.setBatteryHealth(req.getBatteryHealth());
        entity.setAppearanceCondition(req.getAppearanceCondition());
        entity.setTargetProductId(est.targetProductId());
        entity.setTargetProductName(est.targetProductName());
        entity.setEstimatedValue(est.estimatedValue());
        entity.setUpgradeBonus(est.upgradeBonus());
        entity.setTotalTradeInValue(est.totalTradeInValue());
        entity.setCustomerPhone(req.getCustomerPhone().trim());
        entity.setCustomerNote(req.getCustomerNote() != null ? req.getCustomerNote().trim() : null);
        entity.setStatus(TradeInRequest.TradeInStatus.PENDING);

        return toDto(tradeInRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<TradeInDto> getMyRequests(String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        return tradeInRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TradeInDto> getAllRequests() {
        return tradeInRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public TradeInDto updateStatus(Long id, UpdateTradeInStatusRequest req, String actorEmail) {
        TradeInRequest entity = tradeInRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiếu thu cũ #" + id));
        User actor = userService.getEntityByEmail(actorEmail);

        if (entity.getStatus() == TradeInRequest.TradeInStatus.COMPLETED
                || entity.getStatus() == TradeInRequest.TradeInStatus.REJECTED) {
            throw new BadRequestException("Phiếu thu cũ đã kết thúc, không thể thay đổi trạng thái");
        }

        entity.setStatus(req.getStatus());
        if (req.getFinalQuotedValue() != null) {
            entity.setFinalQuotedValue(req.getFinalQuotedValue());
        }
        if (req.getAdminNote() != null) {
            entity.setAdminNote(req.getAdminNote().trim());
        }
        entity.setHandledBy(actor.getFullName());
        TradeInRequest saved = tradeInRepository.save(entity);

        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "MANAGE_TRADE_IN",
                    "TRADE_IN",
                    saved.getRequestCode(),
                    "Cập nhật phiếu thu cũ " + saved.getRequestCode() + " sang " + saved.getStatus(),
                    saved.getDeviceModel() + " (" + saved.getStorage() + ")"
            );
        }
        if (chatService != null && saved.getUser() != null) {
            try {
                BigDecimal quoted = saved.getFinalQuotedValue() != null ? saved.getFinalQuotedValue() : saved.getTotalTradeInValue();
                String msg = "Phiếu thu cũ đổi mới #" + saved.getRequestCode() + " (" + saved.getDeviceModel()
                        + ") đã chuyển sang trạng thái: " + translateStatus(saved.getStatus())
                        + ".\n• Giá trị thu cũ: " + formatVnd(quoted);
                if (saved.getAdminNote() != null && !saved.getAdminNote().isBlank()) {
                    msg += "\n• Ghi chú từ kỹ thuật viên: " + saved.getAdminNote();
                }
                chatService.sendSystemNotification(saved.getUser().getId(), "Thu cũ đổi mới · PhoneHub", msg);
            } catch (Exception ignored) {
                // never fail status update if chat fails
            }
        }
        return toDto(saved);
    }

    private BigDecimal roundTo100k(BigDecimal value) {
        return value.divide(BigDecimal.valueOf(100_000L), 0, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100_000L));
    }

    private String formatVnd(BigDecimal amount) {
        if (amount == null) return "0₫";
        return NumberFormat.getInstance(new Locale("vi", "VN")).format(amount) + "₫";
    }

    private String translateStatus(TradeInRequest.TradeInStatus st) {
        return switch (st) {
            case PENDING -> "Chờ tiếp nhận";
            case INSPECTING -> "Đang thẩm định";
            case APPROVED -> "Đã duyệt báo giá";
            case COMPLETED -> "Hoàn tất lên đời";
            case REJECTED -> "Từ chối";
        };
    }

    public TradeInDto toDto(TradeInRequest e) {
        return new TradeInDto(
                e.getId(),
                e.getRequestCode(),
                e.getUser() != null ? e.getUser().getFullName() : "",
                e.getUser() != null ? e.getUser().getEmail() : "",
                e.getCustomerPhone(),
                e.getDeviceBrand(),
                e.getDeviceModel(),
                e.getStorage(),
                e.getBatteryHealth().name(),
                e.getAppearanceCondition().name(),
                e.getTargetProductId(),
                e.getTargetProductName(),
                e.getEstimatedValue(),
                e.getUpgradeBonus(),
                e.getTotalTradeInValue(),
                e.getFinalQuotedValue(),
                e.getCustomerNote(),
                e.getStatus().name(),
                e.getAdminNote(),
                e.getHandledBy(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }
}
