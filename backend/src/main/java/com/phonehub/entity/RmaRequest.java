package com.phonehub.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "rma_requests")
public class RmaRequest {

    public enum RequestType {
        RETURN_7D,
        WARRANTY_REPAIR
    }

    public enum RmaStatus {
        REQUESTED,
        APPROVED,
        PROCESSING,
        RESOLVED,
        REJECTED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String rmaCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Long orderId;

    @Column(nullable = false, length = 40)
    private String orderCode;

    @Column(nullable = false)
    private Long productId;

    @Column(nullable = false, length = 180)
    private String productName;

    @Column(length = 40)
    private String imei;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private RequestType requestType = RequestType.WARRANTY_REPAIR;

    @Column(nullable = false, length = 500)
    private String reason;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "rma_evidence_images", joinColumns = @JoinColumn(name = "rma_id"))
    @Column(name = "image_url", length = 500)
    private List<String> evidenceImages = new ArrayList<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RmaStatus status = RmaStatus.REQUESTED;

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

    public RmaRequest() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRmaCode() { return rmaCode; }
    public void setRmaCode(String rmaCode) { this.rmaCode = rmaCode; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public Long getOrderId() { return orderId; }
    public void setOrderId(Long orderId) { this.orderId = orderId; }

    public String getOrderCode() { return orderCode; }
    public void setOrderCode(String orderCode) { this.orderCode = orderCode; }

    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }

    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }

    public String getImei() { return imei; }
    public void setImei(String imei) { this.imei = imei; }

    public RequestType getRequestType() { return requestType; }
    public void setRequestType(RequestType requestType) { this.requestType = requestType; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public List<String> getEvidenceImages() { return evidenceImages; }
    public void setEvidenceImages(List<String> evidenceImages) { this.evidenceImages = evidenceImages; }

    public RmaStatus getStatus() { return status; }
    public void setStatus(RmaStatus status) { this.status = status; }

    public String getAdminNote() { return adminNote; }
    public void setAdminNote(String adminNote) { this.adminNote = adminNote; }

    public String getHandledBy() { return handledBy; }
    public void setHandledBy(String handledBy) { this.handledBy = handledBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
