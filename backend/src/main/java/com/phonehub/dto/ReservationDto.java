package com.phonehub.dto;

import java.time.LocalDateTime;

public record ReservationDto(
        Long id,
        String reservationCode,
        Long branchId,
        String branchName,
        String branchAddress,
        String branchPhone,
        Long productId,
        String productName,
        String productThumbnail,
        String color,
        String storage,
        Integer quantity,
        String customerName,
        String customerPhone,
        String status,
        LocalDateTime expiresAt,
        LocalDateTime createdAt
) {
}
