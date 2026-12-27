package com.phonehub.controller;

import com.phonehub.dto.BulkOrderStatusRequest;
import com.phonehub.dto.ConfirmRefundRequest;
import com.phonehub.dto.OrderDto;
import com.phonehub.dto.PageResponse;
import com.phonehub.dto.UpdateOrderStatusRequest;
import com.phonehub.entity.OrderStatus;
import com.phonehub.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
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

    @GetMapping("/pending-count")
    public ResponseEntity<Map<String, Long>> getPendingOrderSummary() {
        return ResponseEntity.ok(orderService.getPendingOrderSummary());
    }

    @PostMapping("/{id}/claim")
    public ResponseEntity<OrderDto> claimOrder(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.claimOrder(id, authentication.getName()));
    }

    @PostMapping("/{id}/release")
    public ResponseEntity<OrderDto> releaseOrder(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.releaseOrder(id, authentication.getName()));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<OrderDto> updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateOrderStatusRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.updateOrderStatus(
                id, request.getStatus(), authentication.getName(), request.getCancelReason()));
    }

    @PostMapping("/{id}/confirm-refund")
    public ResponseEntity<OrderDto> confirmRefund(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ConfirmRefundRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.confirmRefund(id, request, authentication.getName()));
    }

    @PostMapping("/bulk-status")
    public ResponseEntity<Map<String, Object>> bulkUpdateStatus(
            @Valid @RequestBody BulkOrderStatusRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.bulkUpdateOrderStatus(request, authentication.getName()));
    }
}
