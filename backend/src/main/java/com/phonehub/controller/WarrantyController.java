package com.phonehub.controller;

import com.phonehub.dto.WarrantyDto;
import com.phonehub.service.WarrantyService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class WarrantyController {

    private final WarrantyService warrantyService;

    public WarrantyController(WarrantyService warrantyService) {
        this.warrantyService = warrantyService;
    }

    @GetMapping("/api/warranty/lookup")
    public ResponseEntity<WarrantyDto> lookup(@RequestParam String imei) {
        return ResponseEntity.ok(warrantyService.lookupByImei(imei));
    }

    @GetMapping("/api/warranty/my")
    public ResponseEntity<List<WarrantyDto>> getMyWarranties(Authentication authentication) {
        return ResponseEntity.ok(warrantyService.getMyWarranties(authentication.getName()));
    }

    @GetMapping("/api/admin/warranties")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<List<WarrantyDto>> getAllWarranties() {
        return ResponseEntity.ok(warrantyService.getAllWarranties());
    }
}
