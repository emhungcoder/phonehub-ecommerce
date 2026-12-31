package com.phonehub.dto;

import java.time.LocalDateTime;

public record UserAddressDto(
        Long id,
        String label,
        String recipientName,
        String phone,
        String addressLine,
        boolean isDefault,
        LocalDateTime createdAt
) {}
