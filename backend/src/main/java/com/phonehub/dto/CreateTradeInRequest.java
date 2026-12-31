package com.phonehub.dto;

import com.phonehub.entity.TradeInRequest;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class CreateTradeInRequest {

    @NotBlank(message = "Vui lòng chọn dòng máy cũ")
    private String deviceModel;

    @NotBlank(message = "Vui lòng chọn dung lượng")
    private String storage;

    @NotNull(message = "Vui lòng chọn tình trạng pin")
    private TradeInRequest.BatteryHealth batteryHealth;

    @NotNull(message = "Vui lòng chọn ngoại hình máy")
    private TradeInRequest.AppearanceCondition appearanceCondition;

    private Long targetProductId;

    @NotBlank(message = "Vui lòng nhập số điện thoại liên hệ")
    @Size(max = 20)
    private String customerPhone;

    @Size(max = 500)
    private String customerNote;

    public String getDeviceModel() { return deviceModel; }
    public void setDeviceModel(String deviceModel) { this.deviceModel = deviceModel; }

    public String getStorage() { return storage; }
    public void setStorage(String storage) { this.storage = storage; }

    public TradeInRequest.BatteryHealth getBatteryHealth() { return batteryHealth; }
    public void setBatteryHealth(TradeInRequest.BatteryHealth batteryHealth) { this.batteryHealth = batteryHealth; }

    public TradeInRequest.AppearanceCondition getAppearanceCondition() { return appearanceCondition; }
    public void setAppearanceCondition(TradeInRequest.AppearanceCondition appearanceCondition) { this.appearanceCondition = appearanceCondition; }

    public Long getTargetProductId() { return targetProductId; }
    public void setTargetProductId(Long targetProductId) { this.targetProductId = targetProductId; }

    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String customerPhone) { this.customerPhone = customerPhone; }

    public String getCustomerNote() { return customerNote; }
    public void setCustomerNote(String customerNote) { this.customerNote = customerNote; }
}
