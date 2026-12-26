package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PriceHistoryPointDto(
        LocalDateTime date,
        BigDecimal price,
        BigDecimal originalPrice
) {
}
