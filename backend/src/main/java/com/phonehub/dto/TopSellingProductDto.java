package com.phonehub.dto;

import java.math.BigDecimal;

public record TopSellingProductDto(
        Long productId,
        String name,
        String brand,
        String category,
        String thumbnail,
        BigDecimal price,
        int unitsSold,
        BigDecimal revenue,
        int stock
) {}
