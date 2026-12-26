package com.phonehub.controller;

import com.phonehub.dto.CannedResponseRequest;
import com.phonehub.entity.CannedResponse;
import com.phonehub.service.CannedResponseService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/canned-responses")
public class CannedResponseController {

    private final CannedResponseService cannedResponseService;

    public CannedResponseController(CannedResponseService cannedResponseService) {
        this.cannedResponseService = cannedResponseService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<List<CannedResponse>> getAll(
            @RequestParam(defaultValue = "false") boolean activeOnly
    ) {
        return ResponseEntity.ok(cannedResponseService.getAll(activeOnly));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<CannedResponse> create(@Valid @RequestBody CannedResponseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(cannedResponseService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<CannedResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody CannedResponseRequest request
    ) {
        return ResponseEntity.ok(cannedResponseService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        cannedResponseService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa tin nhắn mẫu"));
    }
}
