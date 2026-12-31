package com.phonehub.dto;

import com.phonehub.entity.TradeInRequest;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public class UpdateTradeInStatusRequest {

    @NotNull(message = "Trạng thái không được để trống")
    private TradeInRequest.TradeInStatus status;

    private BigDecimal finalQuotedValue;

    @Size(max = 500)
    private String adminNote;

    public TradeInRequest.TradeInStatus getStatus() { return status; }
    public void setStatus(TradeInRequest.TradeInStatus status) { this.status = status; }

    public BigDecimal getFinalQuotedValue() { return finalQuotedValue; }
    public void setFinalQuotedValue(BigDecimal finalQuotedValue) { this.finalQuotedValue = finalQuotedValue; }

    public String getAdminNote() { return adminNote; }
    public void setAdminNote(String adminNote) { this.adminNote = adminNote; }
}
