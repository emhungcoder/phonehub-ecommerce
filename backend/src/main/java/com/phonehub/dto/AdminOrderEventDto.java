package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminOrderEventDto(
        String eventType, // NEW_ORDER, ORDER_CLAIMED, ORDER_RELEASED, ORDER_STATUS_UPDATED
        Long orderId,
        String orderCode,
        String status,
        String customerName,
        BigDecimal totalAmount,
        String assignedToEmail,
        String assignedToName,
        String actorName,
        LocalDateTime timestamp
) {}
