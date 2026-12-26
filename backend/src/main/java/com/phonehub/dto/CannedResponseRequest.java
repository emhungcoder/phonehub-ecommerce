package com.phonehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CannedResponseRequest {

    @NotBlank(message = "Tiêu đề không được để trống")
    @Size(max = 120)
    private String title;

    @NotBlank(message = "Phím tắt không được để trống (VD: /chao)")
    @Size(max = 40)
    private String shortcut;

    @Size(max = 40)
    private String category = "Chung";

    @NotBlank(message = "Nội dung tin nhắn mẫu không được để trống")
    private String content;

    private Integer sortOrder = 0;

    private boolean active = true;

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getShortcut() { return shortcut; }
    public void setShortcut(String shortcut) { this.shortcut = shortcut; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
