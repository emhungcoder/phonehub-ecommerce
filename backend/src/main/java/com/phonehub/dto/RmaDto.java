package com.phonehub.dto;

import java.time.LocalDateTime;
import java.util.List;

public record RmaDto(
        Long id,
        String rmaCode,
        String customerName,
        String customerEmail,
        Long orderId,
        String orderCode,
        Long productId,
        String productName,
        String imei,
        String requestType,
        String reason,
        List<String> evidenceImages,
        String status,
        String adminNote,
        String handledBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
