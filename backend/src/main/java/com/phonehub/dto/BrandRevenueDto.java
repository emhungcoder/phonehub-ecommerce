package com.phonehub.dto;

import java.math.BigDecimal;

public record BrandRevenueDto(
        String brand,
        BigDecimal revenue,
        long unitsSold,
        long orderCount
) {}
