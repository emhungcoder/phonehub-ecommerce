package com.phonehub.dto;

import com.phonehub.entity.RmaRequest;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class UpdateRmaStatusRequest {

    @NotNull(message = "Trạng thái không được để trống")
    private RmaRequest.RmaStatus status;

    @Size(max = 500)
    private String adminNote;

    public RmaRequest.RmaStatus getStatus() { return status; }
    public void setStatus(RmaRequest.RmaStatus status) { this.status = status; }

    public String getAdminNote() { return adminNote; }
    public void setAdminNote(String adminNote) { this.adminNote = adminNote; }
}
