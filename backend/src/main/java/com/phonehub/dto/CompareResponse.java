package com.phonehub.dto;

import java.util.List;
import java.util.Map;

public record CompareResponse(
        String compareType,    // "PHONE" or "ACCESSORY"
        String category,       // "PHONE", "CASE", "CHARGER", "CABLE", "POWER_BANK", "SCREEN_PROTECTOR", "AUDIO"
        String categoryLabel,  // "Điện thoại", "Cục sạc", "Ốp lưng", ...
        List<ProductDto> products,
        List<RadarMetric> radarData,
        List<CompareSpecRow> specRows
) {
    public record RadarMetric(
            String metric,
            String key,
            Map<Long, Integer> scores
    ) {}

    public record CompareSpecRow(
            String key,
            String label,
            Map<Long, String> values,
            boolean different,
            List<Long> winnerIds
    ) {}
}
