package com.phonehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public class BulkInventoryAdjustRequest {

    @NotEmpty(message = "Vui lòng chọn ít nhất 1 sản phẩm")
    private List<Long> productIds;

    /** SET or ADD */
    @NotBlank(message = "Vui lòng chọn kiểu điều chỉnh (SET hoặc ADD)")
    private String mode;

    @NotNull(message = "Vui lòng nhập số lượng")
    private Integer amount;

    private String note;

    public List<Long> getProductIds() { return productIds; }
    public void setProductIds(List<Long> productIds) { this.productIds = productIds; }

    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }

    public Integer getAmount() { return amount; }
    public void setAmount(Integer amount) { this.amount = amount; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
