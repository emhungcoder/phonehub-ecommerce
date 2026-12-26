package com.phonehub.controller;

import com.phonehub.dto.BranchStockDto;
import com.phonehub.dto.CreateReservationRequest;
import com.phonehub.dto.ReservationDto;
import com.phonehub.entity.Branch;
import com.phonehub.service.ClickCollectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class ClickCollectController {

    private final ClickCollectService clickCollectService;

    public ClickCollectController(ClickCollectService clickCollectService) {
        this.clickCollectService = clickCollectService;
    }

    @GetMapping("/api/branches")
    public ResponseEntity<List<Branch>> getAllBranches() {
        return ResponseEntity.ok(clickCollectService.getAllBranches());
    }

    @GetMapping("/api/products/{productId}/branch-stocks")
    public ResponseEntity<List<BranchStockDto>> getBranchStocks(@PathVariable Long productId) {
        return ResponseEntity.ok(clickCollectService.getBranchStocksForProduct(productId));
    }

    @PostMapping("/api/reservations")
    public ResponseEntity<ReservationDto> createReservation(
            Authentication authentication,
            @Valid @RequestBody CreateReservationRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clickCollectService.createReservation(authentication.getName(), request));
    }

    @GetMapping("/api/reservations/my")
    public ResponseEntity<List<ReservationDto>> getMyReservations(Authentication authentication) {
        return ResponseEntity.ok(clickCollectService.getMyReservations(authentication.getName()));
    }

    @PatchMapping("/api/reservations/{id}/cancel")
    public ResponseEntity<ReservationDto> cancelReservation(
            Authentication authentication,
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(clickCollectService.cancelReservation(authentication.getName(), id));
    }

    @GetMapping("/api/admin/reservations")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<List<ReservationDto>> getAllReservations() {
        return ResponseEntity.ok(clickCollectService.getAllReservations());
    }

    @PatchMapping("/api/admin/reservations/{id}/complete")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<ReservationDto> completeReservation(@PathVariable Long id) {
        return ResponseEntity.ok(clickCollectService.completeReservation(id));
    }
}
