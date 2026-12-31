package com.phonehub.controller;

import com.phonehub.dto.CreateRmaRequest;
import com.phonehub.dto.RmaDto;
import com.phonehub.service.RmaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/rma")
public class RmaController {

    private final RmaService rmaService;

    public RmaController(RmaService rmaService) {
        this.rmaService = rmaService;
    }

    @PostMapping
    public ResponseEntity<RmaDto> createRequest(
            Authentication authentication,
            @Valid @RequestBody CreateRmaRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(rmaService.createRequest(authentication.getName(), request));
    }

    @GetMapping("/my")
    public ResponseEntity<List<RmaDto>> getMyRequests(Authentication authentication) {
        return ResponseEntity.ok(rmaService.getMyRequests(authentication.getName()));
    }
}
