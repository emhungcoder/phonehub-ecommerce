package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PriceAlertDto(
        Long id,
        Long productId,
        String productName,
        BigDecimal currentPrice,
        String email,
        BigDecimal targetPrice,
        boolean notified,
        LocalDateTime notifiedAt,
        LocalDateTime createdAt
) {
}
