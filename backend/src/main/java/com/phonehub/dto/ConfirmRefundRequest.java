package com.phonehub.dto;

import jakarta.validation.constraints.Size;

public class ConfirmRefundRequest {

    @Size(max = 80, message = "Mã giao dịch hoàn tiền tối đa 80 ký tự")
    private String refundTransactionCode;

    @Size(max = 300, message = "Ghi chú tối đa 300 ký tự")
    private String note;

    public ConfirmRefundRequest() {}

    public ConfirmRefundRequest(String refundTransactionCode, String note) {
        this.refundTransactionCode = refundTransactionCode;
        this.note = note;
    }

    public String getRefundTransactionCode() { return refundTransactionCode; }
    public void setRefundTransactionCode(String refundTransactionCode) { this.refundTransactionCode = refundTransactionCode; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
