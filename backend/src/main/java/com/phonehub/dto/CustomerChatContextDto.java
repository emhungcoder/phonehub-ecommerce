package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record CustomerChatContextDto(
        String roomId,
        Long userId,
        String fullName,
        String email,
        String phone,
        String address,
        String membershipTier,
        String membershipTierName,
        int loyaltyPoints,
        BigDecimal totalSpent,
        int totalOrders,
        int completedOrders,
        int activeReservationsCount,
        int activeWarrantiesCount,
        LocalDateTime memberSince,
        List<RecentOrderSummary> recentOrders
) {
    public record RecentOrderSummary(
            Long id,
            String orderCode,
            String status,
            BigDecimal totalAmount,
            int itemCount,
            String primaryItemName,
            LocalDateTime createdAt
    ) {}
}
