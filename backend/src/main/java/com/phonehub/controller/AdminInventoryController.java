package com.phonehub.controller;

import com.phonehub.dto.AdminBranchStockDto;
import com.phonehub.dto.BulkInventoryAdjustRequest;
import com.phonehub.dto.InventoryItemDto;
import com.phonehub.dto.UpdateInventoryRequest;
import com.phonehub.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/inventory")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
public class AdminInventoryController {

    private final InventoryService inventoryService;

    public AdminInventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getInventory(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String stockStatus,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(inventoryService.getInventoryOverview(type, stockStatus, keyword));
    }

    @PatchMapping("/products/{productId}")
    public ResponseEntity<InventoryItemDto> updateProductInventory(
            @PathVariable Long productId,
            @RequestBody UpdateInventoryRequest request
    ) {
        return ResponseEntity.ok(inventoryService.updateProductInventory(productId, request));
    }

    @PostMapping("/bulk-adjust")
    public ResponseEntity<Map<String, Object>> bulkAdjust(@Valid @RequestBody BulkInventoryAdjustRequest request) {
        return ResponseEntity.ok(inventoryService.bulkAdjustInventory(request));
    }

    @GetMapping("/branches")
    public ResponseEntity<List<AdminBranchStockDto>> getBranchStocks(
            @RequestParam(required = false) Long branchId,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(inventoryService.getBranchStocks(branchId, keyword));
    }

    @PatchMapping("/branches/{branchStockId}")
    public ResponseEntity<AdminBranchStockDto> updateBranchStock(
            @PathVariable Long branchStockId,
            @RequestBody Map<String, Integer> body
    ) {
        int quantity = body.getOrDefault("quantity", 0);
        return ResponseEntity.ok(inventoryService.updateBranchStock(branchStockId, quantity));
    }
}
