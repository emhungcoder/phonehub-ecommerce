package com.phonehub.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class CreateReservationRequest {

    @NotNull(message = "Vui lòng chọn chi nhánh nhận hàng")
    private Long branchId;

    @NotNull(message = "Thiếu mã sản phẩm")
    private Long productId;

    private String color;
    private String storage;

    @Min(value = 1, message = "Số lượng tối thiểu là 1")
    private Integer quantity = 1;

    @NotBlank(message = "Vui lòng nhập họ tên người nhận")
    private String customerName;

    @NotBlank(message = "Vui lòng nhập số điện thoại")
    private String customerPhone;

    public Long getBranchId() { return branchId; }
    public void setBranchId(Long branchId) { this.branchId = branchId; }

    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public String getStorage() { return storage; }
    public void setStorage(String storage) { this.storage = storage; }

    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String customerPhone) { this.customerPhone = customerPhone; }
}
