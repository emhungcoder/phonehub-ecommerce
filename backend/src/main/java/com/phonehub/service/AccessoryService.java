package com.phonehub.service;

import com.phonehub.dto.AccessoryComboDto;
import com.phonehub.entity.Accessory;
import com.phonehub.entity.Product;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.AccessoryRepository;
import com.phonehub.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class AccessoryService {

    public static final int COMBO_DISCOUNT_PERCENT = 15;

    private final AccessoryRepository accessoryRepository;
    private final ProductRepository productRepository;

    public AccessoryService(AccessoryRepository accessoryRepository, ProductRepository productRepository) {
        this.accessoryRepository = accessoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<AccessoryComboDto> getCompatibleAccessories(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));

        List<Accessory> list = accessoryRepository.findByActiveTrueAndCompatibleBrandIn(
                List.of(product.getBrand(), "ALL")
        );
        return list.stream().map(this::toComboDto).toList();
    }

    public BigDecimal calculateComboPrice(BigDecimal originalPrice) {
        return originalPrice
                .multiply(BigDecimal.valueOf(100 - COMBO_DISCOUNT_PERCENT))
                .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
    }

    public AccessoryComboDto toComboDto(Accessory a) {
        BigDecimal comboPrice = calculateComboPrice(a.getPrice());
        BigDecimal savings = a.getPrice().subtract(comboPrice);
        return new AccessoryComboDto(
                a.getId(),
                a.getName(),
                a.getCategory(),
                a.getCompatibleBrand(),
                a.getPrice(),
                comboPrice,
                savings,
                COMBO_DISCOUNT_PERCENT,
                a.getStock(),
                a.getDescription()
        );
    }
}
