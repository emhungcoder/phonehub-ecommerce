package com.phonehub.dto;

import java.time.LocalDateTime;

public record ActivityLogDto(
        Long id,
        String actorEmail,
        String actorName,
        String actorRole,
        String action,
        String targetType,
        String targetId,
        String summary,
        String details,
        LocalDateTime createdAt
) {}
