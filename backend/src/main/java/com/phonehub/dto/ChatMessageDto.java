package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ChatMessageDto(
        Long id,
        String roomId,
        Long senderId,
        String senderName,
        String senderRole,
        String content,
        Long productId,
        String productName,
        String productThumbnail,
        BigDecimal productPrice,
        boolean readByAdmin,
        boolean readByCustomer,
        LocalDateTime createdAt
) {
}
