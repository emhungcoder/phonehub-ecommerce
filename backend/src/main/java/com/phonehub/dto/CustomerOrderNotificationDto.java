package com.phonehub.dto;

import java.time.LocalDateTime;

public record CustomerOrderNotificationDto(
        String eventType, // ORDER_STATUS_UPDATED, ORDER_CANCELLED, ORDER_REFUNDED
        Long orderId,
        String orderCode,
        String status,
        String refundStatus,
        String title,
        String message,
        LocalDateTime timestamp
) {}
