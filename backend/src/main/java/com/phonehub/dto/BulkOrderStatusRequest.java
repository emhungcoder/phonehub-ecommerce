package com.phonehub.dto;

import com.phonehub.entity.OrderStatus;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public class BulkOrderStatusRequest {

    @NotEmpty(message = "Vui lòng chọn ít nhất 1 đơn hàng")
    private List<Long> orderIds;

    @NotNull(message = "Trạng thái đích không được để trống")
    private OrderStatus status;

    private String cancelReason;

    public List<Long> getOrderIds() { return orderIds; }
    public void setOrderIds(List<Long> orderIds) { this.orderIds = orderIds; }

    public OrderStatus getStatus() { return status; }
    public void setStatus(OrderStatus status) { this.status = status; }

    public String getCancelReason() { return cancelReason; }
    public void setCancelReason(String cancelReason) { this.cancelReason = cancelReason; }
}
