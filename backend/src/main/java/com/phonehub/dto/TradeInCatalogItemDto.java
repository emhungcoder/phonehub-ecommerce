package com.phonehub.dto;

import java.math.BigDecimal;
import java.util.List;

public record TradeInCatalogItemDto(
        String brand,
        String model,
        BigDecimal baseValue,
        BigDecimal maxUpgradeBonus,
        List<String> storages
) {}
