package com.phonehub.controller;

import com.phonehub.dto.PriceAlertDto;
import com.phonehub.dto.PriceAlertRequest;
import com.phonehub.dto.PriceHistoryPointDto;
import com.phonehub.service.PriceAlertService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
public class PriceAlertController {

    private final PriceAlertService priceAlertService;

    public PriceAlertController(PriceAlertService priceAlertService) {
        this.priceAlertService = priceAlertService;
    }

    @GetMapping("/api/products/{productId}/price-history")
    public ResponseEntity<List<PriceHistoryPointDto>> getPriceHistory(@PathVariable Long productId) {
        return ResponseEntity.ok(priceAlertService.getPriceHistory30Days(productId));
    }

    @PostMapping("/api/products/{productId}/price-alerts")
    public ResponseEntity<PriceAlertDto> createAlert(
            @PathVariable Long productId,
            @Valid @RequestBody PriceAlertRequest request,
            Authentication authentication
    ) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(priceAlertService.createAlert(productId, request, userEmail));
    }

    @GetMapping("/api/price-alerts/my")
    public ResponseEntity<List<PriceAlertDto>> getMyAlerts(Authentication authentication) {
        return ResponseEntity.ok(priceAlertService.getMyAlerts(authentication.getName()));
    }

    @DeleteMapping("/api/price-alerts/{alertId}")
    public ResponseEntity<Map<String, String>> deleteAlert(
            @PathVariable Long alertId,
            Authentication authentication
    ) {
        priceAlertService.deleteAlert(alertId, authentication.getName());
        return ResponseEntity.ok(Map.of("message", "Đã hủy cảnh báo giá"));
    }
}
