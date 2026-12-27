package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminVoucherDto(
        Long id,
        String code,
        String description,
        String discountType,
        BigDecimal discountValue,
        BigDecimal minOrderAmount,
        BigDecimal maxDiscountAmount,
        String minTier,
        Integer usageLimit,
        Integer usedCount,
        boolean active,
        boolean expired,
        LocalDateTime expiresAt
) {}
