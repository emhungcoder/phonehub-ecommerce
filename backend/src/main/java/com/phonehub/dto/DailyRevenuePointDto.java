package com.phonehub.dto;

import java.math.BigDecimal;

public record DailyRevenuePointDto(
        String date,
        String label,
        BigDecimal revenue,
        long orderCount
) {}
