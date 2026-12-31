package com.phonehub.controller;

import com.phonehub.dto.*;
import com.phonehub.service.TradeInService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trade-ins")
public class TradeInController {

    private final TradeInService tradeInService;

    public TradeInController(TradeInService tradeInService) {
        this.tradeInService = tradeInService;
    }

    @GetMapping("/catalog")
    public ResponseEntity<List<TradeInCatalogItemDto>> getCatalog() {
        return ResponseEntity.ok(tradeInService.getCatalog());
    }

    @PostMapping("/estimate")
    public ResponseEntity<TradeInEstimateResponse> estimate(
            @Valid @RequestBody TradeInEstimateRequest request
    ) {
        return ResponseEntity.ok(tradeInService.estimate(request));
    }

    @PostMapping
    public ResponseEntity<TradeInDto> createRequest(
            Authentication authentication,
            @Valid @RequestBody CreateTradeInRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(tradeInService.createRequest(authentication.getName(), request));
    }

    @GetMapping("/my")
    public ResponseEntity<List<TradeInDto>> getMyRequests(Authentication authentication) {
        return ResponseEntity.ok(tradeInService.getMyRequests(authentication.getName()));
    }
}
