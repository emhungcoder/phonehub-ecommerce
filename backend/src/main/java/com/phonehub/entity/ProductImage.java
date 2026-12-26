package com.phonehub.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * Ảnh sản phẩm (gallery). Có thể gắn với một màu cụ thể (color) để hiển thị theo phiên bản.
 * is_thumbnail = true -> ảnh đại diện của sản phẩm (mỗi sản phẩm chỉ có 1 ảnh đại diện).
 */
@Entity
@Table(name = "product_images", indexes = {
        @Index(name = "idx_product_images_product", columnList = "product_id"),
        @Index(name = "idx_product_images_url", columnList = "url")
})
public class ProductImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", nullable = false, foreignKey = @ForeignKey(name = "fk_product_images_product_id"))
    private Product product;

    @Column(nullable = false, length = 500)
    private String url;

    /** Null = ảnh dùng chung cho mọi màu. */
    @Column(length = 60)
    private String color;

    @Column(name = "is_thumbnail", nullable = false)
    private boolean thumbnail = false;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public ProductImage() {}

    public ProductImage(String url, String color, boolean thumbnail, int sortOrder) {
        this.url = url;
        this.color = color;
        this.thumbnail = thumbnail;
        this.sortOrder = sortOrder;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Product getProduct() { return product; }
    public void setProduct(Product product) { this.product = product; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public boolean isThumbnail() { return thumbnail; }
    public void setThumbnail(boolean thumbnail) { this.thumbnail = thumbnail; }

    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
