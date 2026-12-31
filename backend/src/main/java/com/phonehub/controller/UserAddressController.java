package com.phonehub.controller;

import com.phonehub.dto.UserAddressDto;
import com.phonehub.dto.UserAddressRequest;
import com.phonehub.service.UserAddressService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/addresses")
public class UserAddressController {

    private final UserAddressService addressService;

    public UserAddressController(UserAddressService addressService) {
        this.addressService = addressService;
    }

    @GetMapping
    public ResponseEntity<List<UserAddressDto>> getMyAddresses(Authentication authentication) {
        return ResponseEntity.ok(addressService.getMyAddresses(authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<UserAddressDto> createAddress(
            Authentication authentication,
            @Valid @RequestBody UserAddressRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(addressService.createAddress(authentication.getName(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserAddressDto> updateAddress(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody UserAddressRequest request
    ) {
        return ResponseEntity.ok(addressService.updateAddress(authentication.getName(), id, request));
    }

    @PatchMapping("/{id}/default")
    public ResponseEntity<UserAddressDto> setDefault(
            Authentication authentication,
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(addressService.setDefault(authentication.getName(), id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteAddress(
            Authentication authentication,
            @PathVariable Long id
    ) {
        addressService.deleteAddress(authentication.getName(), id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa địa chỉ giao hàng"));
    }
}
