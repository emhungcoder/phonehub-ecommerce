package com.phonehub.dto;

import java.time.LocalDateTime;

public record BrandDto(
        Long id,
        String name,
        String slug,
        String type,
        String tagline,
        String logoUrl,
        int sortOrder,
        boolean active,
        long phoneCount,
        long accessoryCount,
        long totalProductCount,
        LocalDateTime createdAt
) {}
