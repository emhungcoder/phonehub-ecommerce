package com.phonehub.dto;

import com.phonehub.entity.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public class CreateOrderRequest {

    @NotBlank(message = "Vui lòng nhập họ tên người nhận")
    private String shippingName;

    @NotBlank(message = "Vui lòng nhập số điện thoại")
    private String shippingPhone;

    @NotBlank(message = "Vui lòng nhập địa chỉ giao hàng")
    private String shippingAddress;

    private String note;

    @NotNull(message = "Vui lòng chọn phương thức thanh toán")
    private PaymentMethod paymentMethod;

    private String paymentTransactionCode;

    private String voucherCode;
    private Integer pointsToUse = 0;
    private List<Long> accessoryIds;

    @NotEmpty(message = "Giỏ hàng không được trống")
    @Valid
    private List<OrderItemRequest> items;

    public String getShippingName() { return shippingName; }
    public void setShippingName(String shippingName) { this.shippingName = shippingName; }

    public String getShippingPhone() { return shippingPhone; }
    public void setShippingPhone(String shippingPhone) { this.shippingPhone = shippingPhone; }

    public String getShippingAddress() { return shippingAddress; }
    public void setShippingAddress(String shippingAddress) { this.shippingAddress = shippingAddress; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public PaymentMethod getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(PaymentMethod paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getPaymentTransactionCode() { return paymentTransactionCode; }
    public void setPaymentTransactionCode(String paymentTransactionCode) { this.paymentTransactionCode = paymentTransactionCode; }

    public String getVoucherCode() { return voucherCode; }
    public void setVoucherCode(String voucherCode) { this.voucherCode = voucherCode; }

    public Integer getPointsToUse() { return pointsToUse; }
    public void setPointsToUse(Integer pointsToUse) { this.pointsToUse = pointsToUse; }

    public List<Long> getAccessoryIds() { return accessoryIds; }
    public void setAccessoryIds(List<Long> accessoryIds) { this.accessoryIds = accessoryIds; }

    public List<OrderItemRequest> getItems() { return items; }
    public void setItems(List<OrderItemRequest> items) { this.items = items; }
}
