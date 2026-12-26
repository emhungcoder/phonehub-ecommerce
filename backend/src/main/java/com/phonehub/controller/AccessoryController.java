package com.phonehub.controller;

import com.phonehub.dto.AccessoryComboDto;
import com.phonehub.service.AccessoryService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class AccessoryController {

    private final AccessoryService accessoryService;

    public AccessoryController(AccessoryService accessoryService) {
        this.accessoryService = accessoryService;
    }

    @GetMapping("/api/products/{productId}/accessories")
    public ResponseEntity<List<AccessoryComboDto>> getCompatibleAccessories(@PathVariable Long productId) {
        return ResponseEntity.ok(accessoryService.getCompatibleAccessories(productId));
    }
}
