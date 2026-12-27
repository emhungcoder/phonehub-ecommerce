package com.phonehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminUserDto(
        Long id,
        String fullName,
        String email,
        String phone,
        String role,
        boolean enabled,
        String membershipTier,
        String membershipTierName,
        int loyaltyPoints,
        BigDecimal totalSpent,
        long orderCount,
        LocalDateTime createdAt
) {}
