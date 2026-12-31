package com.phonehub.dto;

import com.phonehub.entity.TradeInRequest;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class TradeInEstimateRequest {

    @NotBlank(message = "Vui lòng chọn dòng máy cũ")
    private String deviceModel;

    @NotBlank(message = "Vui lòng chọn dung lượng")
    private String storage;

    @NotNull(message = "Vui lòng chọn tình trạng pin")
    private TradeInRequest.BatteryHealth batteryHealth;

    @NotNull(message = "Vui lòng chọn ngoại hình máy")
    private TradeInRequest.AppearanceCondition appearanceCondition;

    private Long targetProductId;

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
}
