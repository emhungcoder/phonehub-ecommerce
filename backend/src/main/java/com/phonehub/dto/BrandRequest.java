package com.phonehub.dto;

import com.phonehub.entity.Brand;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class BrandRequest {

    @NotBlank(message = "Tên thương hiệu không được để trống")
    @Size(max = 80, message = "Tên thương hiệu tối đa 80 ký tự")
    private String name;

    @NotNull(message = "Loại thương hiệu không được để trống")
    private Brand.BrandType type = Brand.BrandType.PHONE;

    @Size(max = 220, message = "Mô tả ngắn tối đa 220 ký tự")
    private String tagline;

    @Size(max = 500)
    private String logoUrl;

    private Integer sortOrder = 0;

    private boolean active = true;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Brand.BrandType getType() { return type; }
    public void setType(Brand.BrandType type) { this.type = type; }

    public String getTagline() { return tagline; }
    public void setTagline(String tagline) { this.tagline = tagline; }

    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }

    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
