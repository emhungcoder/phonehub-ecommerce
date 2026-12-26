package com.phonehub.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "accessories")
public class Accessory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(nullable = false, length = 40)
    private String category; // CASE, CHARGER, SCREEN_PROTECTOR, CABLE

    @Column(nullable = false, length = 60)
    private String compatibleBrand = "ALL"; // Apple, Samsung, Xiaomi, ALL

    @Column(nullable = false, precision = 15, scale = 0)
    private BigDecimal price;

    @Column(nullable = false)
    private Integer stock = 50;

    @Column(length = 400)
    private String description;

    @Column(nullable = false)
    private boolean active = true;

    @Version
    private Long version;

    public Accessory() {}

    public Accessory(String name, String category, String compatibleBrand, BigDecimal price, Integer stock, String description) {
        this.name = name;
        this.category = category;
        this.compatibleBrand = compatibleBrand;
        this.price = price;
        this.stock = stock;
        this.description = description;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getCompatibleBrand() { return compatibleBrand; }
    public void setCompatibleBrand(String compatibleBrand) { this.compatibleBrand = compatibleBrand; }

    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }

    public Integer getStock() { return stock; }
    public void setStock(Integer stock) { this.stock = stock; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
