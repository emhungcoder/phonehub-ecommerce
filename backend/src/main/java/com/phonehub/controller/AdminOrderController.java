package com.phonehub.controller;

import com.phonehub.dto.BulkOrderStatusRequest;
import com.phonehub.dto.OrderDto;
import com.phonehub.dto.PageResponse;
import com.phonehub.dto.UpdateOrderStatusRequest;
import com.phonehub.entity.OrderStatus;
import com.phonehub.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/orders")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
public class AdminOrderController {

    private final OrderService orderService;

    public AdminOrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<OrderDto>> getAllOrders(
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size
    ) {
        return ResponseEntity.ok(orderService.getAllOrders(status, page, size));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<OrderDto> updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateOrderStatusRequest request
    ) {
        return ResponseEntity.ok(orderService.updateOrderStatus(id, request.getStatus()));
    }

    @PostMapping("/bulk-status")
    public ResponseEntity<Map<String, Object>> bulkUpdateStatus(
            @Valid @RequestBody BulkOrderStatusRequest request
    ) {
        return ResponseEntity.ok(orderService.bulkUpdateOrderStatus(request));
    }
}
