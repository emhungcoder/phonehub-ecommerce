package com.phonehub.dto;

import java.math.BigDecimal;
import java.util.List;

public record BrandOverviewDto(
        String brand,
        long productCount,
        BigDecimal minPrice,
        List<String> categories,
        String sampleThumbnail,
        boolean hasPhones,
        boolean hasAccessories
) {
}
