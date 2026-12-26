package com.phonehub.dto;

import java.math.BigDecimal;

public record AccessoryComboDto(
        Long id,
        String name,
        String category,
        String compatibleBrand,
        BigDecimal originalPrice,
        BigDecimal comboPrice,
        BigDecimal savings,
        int discountPercent,
        Integer stock,
        String description
) {
}
