package com.phonehub.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public class PriceAlertRequest {

    @NotBlank(message = "Vui lòng nhập email nhận thông báo")
    @Email(message = "Email không đúng định dạng")
    private String email;

    @NotNull(message = "Vui lòng nhập mức giá mục tiêu")
    @DecimalMin(value = "100000", message = "Mức giá mục tiêu không hợp lệ")
    private BigDecimal targetPrice;

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public BigDecimal getTargetPrice() { return targetPrice; }
    public void setTargetPrice(BigDecimal targetPrice) { this.targetPrice = targetPrice; }
}
