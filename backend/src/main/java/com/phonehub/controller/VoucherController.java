package com.phonehub.controller;

import com.phonehub.dto.ValidateVoucherRequest;
import com.phonehub.dto.VoucherDto;
import com.phonehub.dto.VoucherValidationResponse;
import com.phonehub.service.VoucherService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/vouchers")
public class VoucherController {

    private final VoucherService voucherService;

    public VoucherController(VoucherService voucherService) {
        this.voucherService = voucherService;
    }

    @GetMapping("/active")
    public ResponseEntity<List<VoucherDto>> getActiveVouchers() {
        return ResponseEntity.ok(voucherService.getActiveVouchers());
    }

    @PostMapping("/validate")
    public ResponseEntity<VoucherValidationResponse> validateVoucher(
            Authentication authentication,
            @Valid @RequestBody ValidateVoucherRequest request
    ) {
        return ResponseEntity.ok(voucherService.validateVoucher(
                request.getCode(), request.getSubtotal(), authentication.getName()
        ));
    }
}
