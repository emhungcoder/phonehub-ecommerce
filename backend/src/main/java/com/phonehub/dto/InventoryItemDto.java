package com.phonehub.dto;

import java.math.BigDecimal;
import java.util.List;

public record InventoryItemDto(
        Long id,
        String name,
        String brand,
        String category,
        String thumbnail,
        BigDecimal price,
        int stock,
        int soldCount,
        boolean active,
        List<VariantStockItem> variants
) {
    public record VariantStockItem(
            Long id,
            String color,
            String colorHex,
            String storage,
            BigDecimal price,
            int stock
    ) {}
}
