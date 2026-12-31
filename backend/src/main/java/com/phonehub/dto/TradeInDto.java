package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TradeInDto(
        Long id,
        String requestCode,
        String customerName,
        String customerEmail,
        String customerPhone,
        String deviceBrand,
        String deviceModel,
        String storage,
        String batteryHealth,
        String appearanceCondition,
        Long targetProductId,
        String targetProductName,
        BigDecimal estimatedValue,
        BigDecimal upgradeBonus,
        BigDecimal totalTradeInValue,
        BigDecimal finalQuotedValue,
        String customerNote,
        String status,
        String adminNote,
        String handledBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
