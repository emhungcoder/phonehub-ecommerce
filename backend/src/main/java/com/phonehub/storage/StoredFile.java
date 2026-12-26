package com.phonehub.storage;

/**
 * Kết quả sau khi lưu file thành công.
 *
 * @param url          đường dẫn public dùng để lưu DB / hiển thị (vd: /uploads/products/abc.webp)
 * @param filename     tên file đã sinh trên storage
 * @param size         dung lượng (bytes)
 * @param contentType  MIME type đã được xác thực
 */
public record StoredFile(String url, String filename, long size, String contentType) {
}
