package com.phonehub.dto;

import java.math.BigDecimal;

public record TradeInEstimateResponse(
        String deviceBrand,
        String deviceModel,
        String storage,
        BigDecimal baseValue,
        BigDecimal estimatedValue,
        BigDecimal upgradeBonus,
        BigDecimal totalTradeInValue,
        Long targetProductId,
        String targetProductName,
        BigDecimal targetProductPrice,
        BigDecimal estimatedBalanceToPay
) {}
