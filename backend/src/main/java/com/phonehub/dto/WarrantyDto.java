package com.phonehub.dto;

import java.time.LocalDateTime;

public record WarrantyDto(
        Long id,
        String imei,
        Long orderId,
        String orderCode,
        Long productId,
        String productName,
        String productThumbnail,
        String color,
        String storage,
        String customerName,
        String customerPhone,
        LocalDateTime activatedAt,
        LocalDateTime expiresAt,
        String status,
        long remainingDays
) {
}
