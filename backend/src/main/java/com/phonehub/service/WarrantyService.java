package com.phonehub.service;

import com.phonehub.dto.WarrantyDto;
import com.phonehub.entity.DeviceWarranty;
import com.phonehub.entity.Order;
import com.phonehub.entity.OrderItem;
import com.phonehub.entity.Product;
import com.phonehub.entity.User;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.DeviceWarrantyRepository;
import com.phonehub.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

@Service
public class WarrantyService {

    private final DeviceWarrantyRepository warrantyRepository;
    private final UserService userService;
    private final ProductRepository productRepository;
    private final Random random = new Random();

    public WarrantyService(DeviceWarrantyRepository warrantyRepository, UserService userService) {
        this(warrantyRepository, userService, null);
    }

    @Autowired
    public WarrantyService(
            DeviceWarrantyRepository warrantyRepository,
            UserService userService,
            ProductRepository productRepository
    ) {
        this.warrantyRepository = warrantyRepository;
        this.userService = userService;
        this.productRepository = productRepository;
    }

    /**
     * Tự động gán mã IMEI (chuẩn 15 chữ số Luhn) và kích hoạt bảo hành điện tử 12 tháng khi đơn hàng hoàn thành.
     */
    @Transactional
    public List<DeviceWarranty> activateWarrantyForOrder(Order order) {
        if (warrantyRepository.existsByOrderId(order.getId())) {
            return warrantyRepository.findByOrderIdOrderByIdAsc(order.getId());
        }

        LocalDateTime activatedAt = order.getCompletedAt() != null ? order.getCompletedAt() : LocalDateTime.now();
        LocalDateTime expiresAt = activatedAt.plusMonths(12);
        List<DeviceWarranty> created = new ArrayList<>();

        for (OrderItem item : order.getItems()) {
            if (!isEligiblePhoneItem(item)) {
                continue;
            }
            int qty = item.getQuantity() != null ? item.getQuantity() : 1;
            for (int i = 0; i < qty; i++) {
                DeviceWarranty w = new DeviceWarranty();
                w.setImei(generateUniqueImei());
                w.setOrderId(order.getId());
                w.setOrderCode(order.getOrderCode());
                w.setUserId(order.getUser().getId());
                w.setProductId(item.getProductId());
                w.setProductName(item.getProductName());
                w.setProductThumbnail(item.getProductThumbnail());
                w.setColor(item.getColor());
                w.setStorage(item.getStorage());
                w.setCustomerName(order.getShippingName());
                w.setCustomerPhone(order.getShippingPhone());
                w.setActivatedAt(activatedAt);
                w.setExpiresAt(expiresAt);
                w.setStatus(DeviceWarranty.WarrantyStatus.ACTIVE);
                created.add(warrantyRepository.save(w));
            }
        }
        return created;
    }

    /**
     * Chỉ cấp mã IMEI cho điện thoại (bỏ qua phụ kiện combo ACCESSORY, phụ kiện độc lập PRODUCT_ACCESSORY
     * và dữ liệu cũ có itemType=PHONE nhưng product.category != PHONE).
     */
    private boolean isEligiblePhoneItem(OrderItem item) {
        if (item.getItemType() != null && !"PHONE".equalsIgnoreCase(item.getItemType())) {
            return false;
        }
        if (productRepository != null && item.getProductId() != null) {
            Product product = productRepository.findById(item.getProductId()).orElse(null);
            if (product != null && product.getCategory() != null && !"PHONE".equalsIgnoreCase(product.getCategory())) {
                return false;
            }
        }
        return true;
    }

    @Transactional(readOnly = true)
    public WarrantyDto lookupByImei(String imei) {
        if (imei == null || imei.trim().isEmpty()) {
            throw new ResourceNotFoundException("Vui lòng nhập mã IMEI cần tra cứu");
        }
        DeviceWarranty warranty = warrantyRepository.findByImei(imei.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin bảo hành cho IMEI: " + imei.trim()));
        return toDto(warranty);
    }

    @Transactional(readOnly = true)
    public List<WarrantyDto> getByOrderId(Long orderId) {
        return warrantyRepository.findByOrderIdOrderByIdAsc(orderId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<WarrantyDto> getMyWarranties(String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        return warrantyRepository.findByUserIdOrderByActivatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<WarrantyDto> getAllWarranties() {
        return warrantyRepository.findAllByOrderByActivatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    private String generateUniqueImei() {
        for (int attempt = 0; attempt < 20; attempt++) {
            String candidate = generateLuhnImei();
            if (!warrantyRepository.existsByImei(candidate)) {
                return candidate;
            }
        }
        return "35" + System.currentTimeMillis();
    }

    private String generateLuhnImei() {
        StringBuilder sb = new StringBuilder("35");
        for (int i = 0; i < 12; i++) {
            sb.append(random.nextInt(10));
        }
        int sum = 0;
        for (int i = 0; i < 14; i++) {
            int digit = sb.charAt(i) - '0';
            if (i % 2 == 1) {
                digit *= 2;
                if (digit > 9) digit -= 9;
            }
            sum += digit;
        }
        int checkDigit = (10 - (sum % 10)) % 10;
        sb.append(checkDigit);
        return sb.toString();
    }

    public WarrantyDto toDto(DeviceWarranty w) {
        LocalDateTime now = LocalDateTime.now();
        boolean expired = w.getExpiresAt().isBefore(now);
        String effectiveStatus = (w.getStatus() == DeviceWarranty.WarrantyStatus.ACTIVE && expired)
                ? DeviceWarranty.WarrantyStatus.EXPIRED.name()
                : w.getStatus().name();
        long remainingDays = expired ? 0 : Math.max(0, Duration.between(now, w.getExpiresAt()).toDays());

        return new WarrantyDto(
                w.getId(),
                w.getImei(),
                w.getOrderId(),
                w.getOrderCode(),
                w.getProductId(),
                w.getProductName(),
                w.getProductThumbnail(),
                w.getColor(),
                w.getStorage(),
                w.getCustomerName(),
                w.getCustomerPhone(),
                w.getActivatedAt(),
                w.getExpiresAt(),
                effectiveStatus,
                remainingDays
        );
    }
}
