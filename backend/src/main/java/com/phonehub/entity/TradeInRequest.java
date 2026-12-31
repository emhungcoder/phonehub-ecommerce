package com.phonehub.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "trade_in_requests")
public class TradeInRequest {

    public enum BatteryHealth {
        ABOVE_90,
        FROM_80_TO_89,
        BELOW_80
    }

    public enum AppearanceCondition {
        LIKE_NEW_99,
        LIGHT_SCRATCH,
        DENTED_OR_CRACKED
    }

    public enum TradeInStatus {
        PENDING,
        INSPECTING,
        APPROVED,
        COMPLETED,
        REJECTED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String requestCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 50)
    private String deviceBrand;

    @Column(nullable = false, length = 120)
    private String deviceModel;

    @Column(nullable = false, length = 20)
    private String storage;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BatteryHealth batteryHealth = BatteryHealth.ABOVE_90;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private AppearanceCondition appearanceCondition = AppearanceCondition.LIKE_NEW_99;

    private Long targetProductId;

    @Column(length = 180)
    private String targetProductName;

    @Column(nullable = false, precision = 15, scale = 0)
    private BigDecimal estimatedValue = BigDecimal.ZERO;

    @Column(nullable = false, precision = 15, scale = 0)
    private BigDecimal upgradeBonus = BigDecimal.ZERO;

    @Column(nullable = false, precision = 15, scale = 0)
    private BigDecimal totalTradeInValue = BigDecimal.ZERO;

    @Column(precision = 15, scale = 0)
    private BigDecimal finalQuotedValue;

    @Column(nullable = false, length = 20)
    private String customerPhone;

    @Column(length = 500)
    private String customerNote;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TradeInStatus status = TradeInStatus.PENDING;

    @Column(length = 500)
    private String adminNote;

    @Column(length = 120)
    private String handledBy;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public TradeInRequest() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRequestCode() { return requestCode; }
    public void setRequestCode(String requestCode) { this.requestCode = requestCode; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public String getDeviceBrand() { return deviceBrand; }
    public void setDeviceBrand(String deviceBrand) { this.deviceBrand = deviceBrand; }

    public String getDeviceModel() { return deviceModel; }
    public void setDeviceModel(String deviceModel) { this.deviceModel = deviceModel; }

    public String getStorage() { return storage; }
    public void setStorage(String storage) { this.storage = storage; }

    public BatteryHealth getBatteryHealth() { return batteryHealth; }
    public void setBatteryHealth(BatteryHealth batteryHealth) { this.batteryHealth = batteryHealth; }

    public AppearanceCondition getAppearanceCondition() { return appearanceCondition; }
    public void setAppearanceCondition(AppearanceCondition appearanceCondition) { this.appearanceCondition = appearanceCondition; }

    public Long getTargetProductId() { return targetProductId; }
    public void setTargetProductId(Long targetProductId) { this.targetProductId = targetProductId; }

    public String getTargetProductName() { return targetProductName; }
    public void setTargetProductName(String targetProductName) { this.targetProductName = targetProductName; }

    public BigDecimal getEstimatedValue() { return estimatedValue; }
    public void setEstimatedValue(BigDecimal estimatedValue) { this.estimatedValue = estimatedValue; }

    public BigDecimal getUpgradeBonus() { return upgradeBonus; }
    public void setUpgradeBonus(BigDecimal upgradeBonus) { this.upgradeBonus = upgradeBonus; }

    public BigDecimal getTotalTradeInValue() { return totalTradeInValue; }
    public void setTotalTradeInValue(BigDecimal totalTradeInValue) { this.totalTradeInValue = totalTradeInValue; }

    public BigDecimal getFinalQuotedValue() { return finalQuotedValue; }
    public void setFinalQuotedValue(BigDecimal finalQuotedValue) { this.finalQuotedValue = finalQuotedValue; }

    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String customerPhone) { this.customerPhone = customerPhone; }

    public String getCustomerNote() { return customerNote; }
    public void setCustomerNote(String customerNote) { this.customerNote = customerNote; }

    public TradeInStatus getStatus() { return status; }
    public void setStatus(TradeInStatus status) { this.status = status; }

    public String getAdminNote() { return adminNote; }
    public void setAdminNote(String adminNote) { this.adminNote = adminNote; }

    public String getHandledBy() { return handledBy; }
    public void setHandledBy(String handledBy) { this.handledBy = handledBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
