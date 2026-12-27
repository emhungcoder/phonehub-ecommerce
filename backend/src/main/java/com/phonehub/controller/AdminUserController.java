package com.phonehub.controller;

import com.phonehub.dto.AdminUserDto;
import com.phonehub.dto.CreateStaffRequest;
import com.phonehub.entity.Role;
import com.phonehub.service.AdminUserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
public class AdminUserController {

    private final AdminUserService adminUserService;

    public AdminUserController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping
    public ResponseEntity<List<AdminUserDto>> getUsers(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(adminUserService.getAllUsers(role, keyword));
    }

    @PostMapping("/staff")
    public ResponseEntity<AdminUserDto> createStaff(@Valid @RequestBody CreateStaffRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminUserService.createStaff(request));
    }

    @PatchMapping("/{id}/role")
    public ResponseEntity<AdminUserDto> updateRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication
    ) {
        Role nextRole = Role.valueOf(body.get("role"));
        return ResponseEntity.ok(adminUserService.updateRole(id, nextRole, authentication.getName()));
    }

    @PatchMapping("/{id}/toggle-enabled")
    public ResponseEntity<AdminUserDto> toggleEnabled(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(adminUserService.toggleEnabled(id, authentication.getName()));
    }
}
