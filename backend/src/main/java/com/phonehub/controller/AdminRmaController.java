package com.phonehub.controller;

import com.phonehub.dto.RmaDto;
import com.phonehub.dto.UpdateRmaStatusRequest;
import com.phonehub.service.RmaService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/rma")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
public class AdminRmaController {

    private final RmaService rmaService;

    public AdminRmaController(RmaService rmaService) {
        this.rmaService = rmaService;
    }

    @GetMapping
    public ResponseEntity<List<RmaDto>> getAll() {
        return ResponseEntity.ok(rmaService.getAllRequests());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<RmaDto> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateRmaStatusRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(rmaService.updateStatus(id, request, authentication.getName()));
    }
}
