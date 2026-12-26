package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record VoucherDto(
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
        LocalDateTime expiresAt
) {
}
