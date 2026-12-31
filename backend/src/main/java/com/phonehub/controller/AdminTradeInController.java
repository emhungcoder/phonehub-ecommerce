package com.phonehub.controller;

import com.phonehub.dto.TradeInDto;
import com.phonehub.dto.UpdateTradeInStatusRequest;
import com.phonehub.service.TradeInService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/trade-ins")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
public class AdminTradeInController {

    private final TradeInService tradeInService;

    public AdminTradeInController(TradeInService tradeInService) {
        this.tradeInService = tradeInService;
    }

    @GetMapping
    public ResponseEntity<List<TradeInDto>> getAll() {
        return ResponseEntity.ok(tradeInService.getAllRequests());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<TradeInDto> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateTradeInStatusRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(tradeInService.updateStatus(id, request, authentication.getName()));
    }
}
