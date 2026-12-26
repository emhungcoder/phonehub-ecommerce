package com.phonehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public class BulkProductActionRequest {

    @NotEmpty(message = "Vui lòng chọn ít nhất 1 sản phẩm")
    private List<Long> productIds;

    /**
     * Supported actions:
     * DELETE, SET_FLASH_SALE, UNSET_FLASH_SALE, SET_FEATURED, UNSET_FEATURED,
     * ACTIVATE, DEACTIVATE, ADJUST_STOCK, SET_STOCK, APPLY_DISCOUNT_PERCENT
     */
    @NotBlank(message = "Hành động không được để trống")
    private String action;

    /** Optional numeric parameter for ADJUST_STOCK (+/- delta), SET_STOCK, APPLY_DISCOUNT_PERCENT (1-70). */
    private Integer value;

    public List<Long> getProductIds() { return productIds; }
    public void setProductIds(List<Long> productIds) { this.productIds = productIds; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public Integer getValue() { return value; }
    public void setValue(Integer value) { this.value = value; }
}
