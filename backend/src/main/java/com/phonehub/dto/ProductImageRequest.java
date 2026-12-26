package com.phonehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Một ảnh trong form Thêm/Sửa sản phẩm. URL lấy từ API POST /api/upload.
 */
public class ProductImageRequest {

    @NotBlank(message = "Đường dẫn ảnh không được để trống")
    @Size(max = 500, message = "Đường dẫn ảnh quá dài")
    private String url;

    @Size(max = 60)
    private String color;

    private boolean thumbnail;

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public boolean isThumbnail() { return thumbnail; }
    public void setThumbnail(boolean thumbnail) { this.thumbnail = thumbnail; }
}
