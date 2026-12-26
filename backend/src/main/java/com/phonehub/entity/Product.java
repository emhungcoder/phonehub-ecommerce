package com.phonehub.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, unique = true, length = 220)
    private String slug;

    @Column(nullable = false, length = 80)
    private String brand;

    /**
     * Danh mục sản phẩm: PHONE, CASE (Ốp lưng), CHARGER (Cục sạc), CABLE (Dây sạc),
     * POWER_BANK (Pin dự phòng), SCREEN_PROTECTOR (Kính cường lực), AUDIO (Tai nghe).
     */
    @Column(nullable = false, length = 40)
    private String category = "PHONE";

    @Column(nullable = false, precision = 15, scale = 0)
    private BigDecimal price;

    @Column(nullable = false, precision = 15, scale = 0)
    private BigDecimal originalPrice;

    @Column(nullable = false)
    private Integer discountPercent = 0;

    @Column(nullable = false)
    private Integer stock = 0;

    @Column(nullable = false)
    private Double rating = 4.8;

    @Column(nullable = false)
    private Integer reviewCount = 0;

    @Column(nullable = false)
    private Integer soldCount = 0;

    /**
     * URL ảnh đại diện (denormalized từ ProductImage.is_thumbnail) để truy vấn danh sách nhanh.
     * Luôn được đồng bộ qua {@link #syncThumbnail()} - không gán tay.
     */
    @Column(nullable = false, length = 500)
    private String thumbnail = "";

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("sortOrder ASC, id ASC")
    @BatchSize(size = 50)
    private List<ProductImage> images = new ArrayList<>();

    @Column(columnDefinition = "TEXT")
    private String description;

    // Technical Specifications
    @Column(length = 40)
    private String ram;

    @Column(length = 40)
    private String storage;

    @Column(length = 200)
    private String screen;

    @Column(length = 150)
    private String chipset;

    @Column(length = 250)
    private String rearCamera;

    @Column(length = 150)
    private String frontCamera;

    @Column(length = 150)
    private String battery;

    @Column(length = 100)
    private String os;

    @Column(length = 200)
    private String connectivity;

    @Column(nullable = false)
    private boolean featured = false;

    @Column(nullable = false)
    private boolean flashSale = false;

    @Column(nullable = false)
    private boolean active = true;

    @Version
    private Long version = 0L;

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private List<ProductVariant> variants = new ArrayList<>();

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        recalculateDiscount();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
        recalculateDiscount();
    }

    public void recalculateDiscount() {
        if (originalPrice != null && price != null
                && originalPrice.compareTo(BigDecimal.ZERO) > 0
                && originalPrice.compareTo(price) > 0) {
            BigDecimal diff = originalPrice.subtract(price);
            BigDecimal pct = diff.multiply(BigDecimal.valueOf(100))
                    .divide(originalPrice, 0, RoundingMode.HALF_UP);
            this.discountPercent = pct.intValue();
        } else {
            this.discountPercent = 0;
        }
    }

    public void addVariant(ProductVariant variant) {
        variant.setProduct(this);
        this.variants.add(variant);
    }

    public void addImage(ProductImage image) {
        image.setProduct(this);
        this.images.add(image);
    }

    /**
     * Đảm bảo luôn có đúng 1 ảnh đại diện và cập nhật cột thumbnail.
     */
    public void syncThumbnail() {
        if (images.isEmpty()) {
            this.thumbnail = "";
            return;
        }
        ProductImage chosen = images.stream().filter(ProductImage::isThumbnail).findFirst().orElse(images.get(0));
        for (ProductImage img : images) {
            img.setThumbnail(img == chosen);
        }
        this.thumbnail = chosen.getUrl();
    }

    public Product() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }

    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }

    public BigDecimal getOriginalPrice() { return originalPrice; }
    public void setOriginalPrice(BigDecimal originalPrice) { this.originalPrice = originalPrice; }

    public Integer getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(Integer discountPercent) { this.discountPercent = discountPercent; }

    public Integer getStock() { return stock; }
    public void setStock(Integer stock) { this.stock = stock; }

    public Double getRating() { return rating; }
    public void setRating(Double rating) { this.rating = rating; }

    public Integer getReviewCount() { return reviewCount; }
    public void setReviewCount(Integer reviewCount) { this.reviewCount = reviewCount; }

    public Integer getSoldCount() { return soldCount; }
    public void setSoldCount(Integer soldCount) { this.soldCount = soldCount; }

    public String getThumbnail() { return thumbnail; }
    public void setThumbnail(String thumbnail) { this.thumbnail = thumbnail; }

    public List<ProductImage> getImages() { return images; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getRam() { return ram; }
    public void setRam(String ram) { this.ram = ram; }

    public String getStorage() { return storage; }
    public void setStorage(String storage) { this.storage = storage; }

    public String getScreen() { return screen; }
    public void setScreen(String screen) { this.screen = screen; }

    public String getChipset() { return chipset; }
    public void setChipset(String chipset) { this.chipset = chipset; }

    public String getRearCamera() { return rearCamera; }
    public void setRearCamera(String rearCamera) { this.rearCamera = rearCamera; }

    public String getFrontCamera() { return frontCamera; }
    public void setFrontCamera(String frontCamera) { this.frontCamera = frontCamera; }

    public String getBattery() { return battery; }
    public void setBattery(String battery) { this.battery = battery; }

    public String getOs() { return os; }
    public void setOs(String os) { this.os = os; }

    public String getConnectivity() { return connectivity; }
    public void setConnectivity(String connectivity) { this.connectivity = connectivity; }

    public boolean isFeatured() { return featured; }
    public void setFeatured(boolean featured) { this.featured = featured; }

    public boolean isFlashSale() { return flashSale; }
    public void setFlashSale(boolean flashSale) { this.flashSale = flashSale; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public List<ProductVariant> getVariants() { return variants; }
    public void setVariants(List<ProductVariant> variants) { this.variants = variants; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
