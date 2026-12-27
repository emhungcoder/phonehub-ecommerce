package com.phonehub.controller;

import com.phonehub.dto.AdminVoucherDto;
import com.phonehub.dto.VoucherRequest;
import com.phonehub.service.VoucherService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/vouchers")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
public class AdminVoucherController {

    private final VoucherService voucherService;

    public AdminVoucherController(VoucherService voucherService) {
        this.voucherService = voucherService;
    }

    @GetMapping
    public ResponseEntity<List<AdminVoucherDto>> getAll() {
        return ResponseEntity.ok(voucherService.getAllAdminVouchers());
    }

    @PostMapping
    public ResponseEntity<AdminVoucherDto> create(@Valid @RequestBody VoucherRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(voucherService.createVoucher(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AdminVoucherDto> update(
            @PathVariable Long id,
            @Valid @RequestBody VoucherRequest request
    ) {
        return ResponseEntity.ok(voucherService.updateVoucher(id, request));
    }

    @PatchMapping("/{id}/toggle-active")
    public ResponseEntity<AdminVoucherDto> toggleActive(@PathVariable Long id) {
        return ResponseEntity.ok(voucherService.toggleActive(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        voucherService.deleteVoucher(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa mã giảm giá"));
    }
}
