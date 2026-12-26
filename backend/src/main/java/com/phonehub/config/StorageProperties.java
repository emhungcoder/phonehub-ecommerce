package com.phonehub.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Cấu hình lưu trữ file (ảnh sản phẩm, ảnh đánh giá...).
 * provider = local  -> lưu trên ổ đĩa server (LocalFileStorageService)
 * Sau này có thể thêm provider = cloudinary | s3 mà không đổi code nghiệp vụ.
 */
@Component
@ConfigurationProperties(prefix = "app.storage")
public class StorageProperties {

    private String provider = "local";
    private String uploadDir = "uploads";
    private String publicUrlPrefix = "/uploads";
    private long maxFileSizeMb = 5;
    private int maxFilesPerRequest = 10;
    private List<String> allowedExtensions = List.of("jpg", "jpeg", "png", "webp");

    public long getMaxFileSizeBytes() {
        return maxFileSizeMb * 1024L * 1024L;
    }

    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }

    public String getUploadDir() { return uploadDir; }
    public void setUploadDir(String uploadDir) { this.uploadDir = uploadDir; }

    public String getPublicUrlPrefix() { return publicUrlPrefix; }
    public void setPublicUrlPrefix(String publicUrlPrefix) { this.publicUrlPrefix = publicUrlPrefix; }

    public long getMaxFileSizeMb() { return maxFileSizeMb; }
    public void setMaxFileSizeMb(long maxFileSizeMb) { this.maxFileSizeMb = maxFileSizeMb; }

    public int getMaxFilesPerRequest() { return maxFilesPerRequest; }
    public void setMaxFilesPerRequest(int maxFilesPerRequest) { this.maxFilesPerRequest = maxFilesPerRequest; }

    public List<String> getAllowedExtensions() { return allowedExtensions; }
    public void setAllowedExtensions(List<String> allowedExtensions) { this.allowedExtensions = allowedExtensions; }
}
