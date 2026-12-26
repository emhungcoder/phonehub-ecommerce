package com.phonehub.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ReviewDto(
        Long id,
        Long productId,
        Long userId,
        String userName,
        String userTier,
        Integer rating,
        String comment,
        List<String> images,
        boolean verifiedPurchase,
        LocalDateTime createdAt
) {
}
