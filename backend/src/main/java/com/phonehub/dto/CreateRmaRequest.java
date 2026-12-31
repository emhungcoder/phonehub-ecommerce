package com.phonehub.dto;

import com.phonehub.entity.RmaRequest;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

public class CreateRmaRequest {

    @NotNull(message = "Thiếu mã đơn hàng")
    private Long orderId;

    @NotNull(message = "Vui lòng chọn sản phẩm cần hỗ trợ")
    private Long productId;

    private String imei;

    @NotNull(message = "Vui lòng chọn loại yêu cầu")
    private RmaRequest.RequestType requestType;

    @NotBlank(message = "Vui lòng mô tả lỗi hoặc lý do đổi trả")
    @Size(min = 5, max = 500, message = "Mô tả cần từ 5 đến 500 ký tự")
    private String reason;

    private List<String> evidenceImages = new ArrayList<>();

    public Long getOrderId() { return orderId; }
    public void setOrderId(Long orderId) { this.orderId = orderId; }

    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }

    public String getImei() { return imei; }
    public void setImei(String imei) { this.imei = imei; }

    public RmaRequest.RequestType getRequestType() { return requestType; }
    public void setRequestType(RmaRequest.RequestType requestType) { this.requestType = requestType; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public List<String> getEvidenceImages() { return evidenceImages; }
    public void setEvidenceImages(List<String> evidenceImages) { this.evidenceImages = evidenceImages; }
}
