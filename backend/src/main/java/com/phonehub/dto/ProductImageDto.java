package com.phonehub.dto;

public class ProductImageDto {
    private Long id;
    private String url;
    private String color;
    private boolean thumbnail;
    private int sortOrder;

    public ProductImageDto() {}

    public ProductImageDto(Long id, String url, String color, boolean thumbnail, int sortOrder) {
        this.id = id;
        this.url = url;
        this.color = color;
        this.thumbnail = thumbnail;
        this.sortOrder = sortOrder;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public boolean isThumbnail() { return thumbnail; }
    public void setThumbnail(boolean thumbnail) { this.thumbnail = thumbnail; }

    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}
