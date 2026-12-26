package com.phonehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public class ValidateVoucherRequest {

    @NotBlank(message = "Vui lòng nhập mã giảm giá")
    private String code;

    @NotNull(message = "Thiếu giá trị đơn hàng")
    private BigDecimal subtotal;

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }
}
