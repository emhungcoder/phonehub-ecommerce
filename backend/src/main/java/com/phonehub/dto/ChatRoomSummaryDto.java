package com.phonehub.dto;

import java.time.LocalDateTime;

public record ChatRoomSummaryDto(
        String roomId,
        String customerName,
        String lastMessage,
        LocalDateTime lastMessageAt,
        long unreadCount
) {
}
