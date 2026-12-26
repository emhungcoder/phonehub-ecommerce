package com.phonehub.storage;

import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;

/**
 * Abstraction cho tầng lưu trữ file.
 * Triển khai hiện tại: {@link LocalFileStorageService} (ổ đĩa server).
 * Có thể bổ sung CloudinaryFileStorageService / S3FileStorageService
 * và chọn qua cấu hình app.storage.provider mà không phải sửa tầng Service/Controller.
 */
public interface FileStorageService {

    /**
     * Lưu file do người dùng upload. Bắt buộc kiểm tra định dạng, nội dung (magic bytes) và dung lượng.
     */
    StoredFile store(MultipartFile file, String folder);

    /**
     * Lưu file nội bộ đáng tin cậy (seed data, migration). Không áp dụng whitelist định dạng.
     */
    StoredFile storeTrusted(InputStream content, String originalFilename, String folder);

    /** URL có thuộc quyền quản lý của storage này hay không (để biết có được phép xóa). */
    boolean isManagedUrl(String url);

    /** File tương ứng với URL có còn tồn tại không. */
    boolean exists(String url);

    /** Xóa file theo URL public. Bỏ qua nếu không phải URL do storage quản lý. */
    void delete(String url);
}
