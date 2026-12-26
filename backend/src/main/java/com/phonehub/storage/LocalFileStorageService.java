package com.phonehub.storage;

import com.phonehub.config.StorageProperties;
import com.phonehub.exception.StorageException;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "local", matchIfMissing = true)
public class LocalFileStorageService implements FileStorageService {

    private static final Logger log = LoggerFactory.getLogger(LocalFileStorageService.class);
    private static final Pattern SAFE_FOLDER = Pattern.compile("^[a-z0-9][a-z0-9-]{0,40}$");
    private static final Pattern SAFE_EXT = Pattern.compile("^[a-z0-9]{1,5}$");

    private final StorageProperties properties;
    private Path rootLocation;

    public LocalFileStorageService(StorageProperties properties) {
        this.properties = properties;
    }

    @PostConstruct
    void init() {
        rootLocation = Paths.get(properties.getUploadDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(rootLocation);
            log.info("Local file storage initialized at {}", rootLocation);
        } catch (IOException e) {
            throw new IllegalStateException("Không thể khởi tạo thư mục upload: " + rootLocation, e);
        }
    }

    public Path getRootLocation() {
        return rootLocation;
    }

    @Override
    public StoredFile store(MultipartFile file, String folder) {
        validateFolder(folder);

        if (file == null || file.isEmpty()) {
            throw new StorageException("File tải lên đang trống");
        }
        if (file.getSize() > properties.getMaxFileSizeBytes()) {
            throw new StorageException("Ảnh \"" + safeName(file.getOriginalFilename())
                    + "\" vượt quá dung lượng cho phép " + properties.getMaxFileSizeMb() + "MB");
        }

        String declaredExt = extractExtension(file.getOriginalFilename());
        if (declaredExt == null || !properties.getAllowedExtensions().contains(declaredExt)) {
            throw new StorageException("Định dạng không được hỗ trợ. Chỉ chấp nhận: "
                    + String.join(", ", properties.getAllowedExtensions()).toUpperCase(Locale.ROOT));
        }

        try (InputStream raw = file.getInputStream();
             BufferedInputStream in = new BufferedInputStream(raw)) {

            ImageType detected = detectImageType(in);
            if (detected == null || !detected.matchesExtension(declaredExt)) {
                throw new StorageException("File \"" + safeName(file.getOriginalFilename())
                        + "\" không phải là ảnh hợp lệ (nội dung không khớp định dạng)");
            }

            String filename = UUID.randomUUID().toString().replace("-", "") + "." + detected.canonicalExtension;
            Path target = writeToFolder(in, folder, filename);
            return new StoredFile(buildUrl(folder, filename), filename, Files.size(target), detected.mimeType);
        } catch (IOException e) {
            throw new StorageException("Không thể lưu file, vui lòng thử lại", HttpStatus.INTERNAL_SERVER_ERROR, e);
        }
    }

    @Override
    public StoredFile storeTrusted(InputStream content, String originalFilename, String folder) {
        validateFolder(folder);
        String ext = extractExtension(originalFilename);
        if (ext == null || !SAFE_EXT.matcher(ext).matches()) {
            ext = "bin";
        }
        String filename = UUID.randomUUID().toString().replace("-", "") + "." + ext;
        try (InputStream in = content) {
            Path target = writeToFolder(in, folder, filename);
            return new StoredFile(buildUrl(folder, filename), filename, Files.size(target), Files.probeContentType(target));
        } catch (IOException e) {
            throw new StorageException("Không thể lưu file nội bộ", HttpStatus.INTERNAL_SERVER_ERROR, e);
        }
    }

    @Override
    public boolean isManagedUrl(String url) {
        return url != null && url.startsWith(properties.getPublicUrlPrefix() + "/");
    }

    @Override
    public boolean exists(String url) {
        Path path = resolveManagedPath(url);
        return path != null && Files.isRegularFile(path);
    }

    @Override
    public void delete(String url) {
        Path path = resolveManagedPath(url);
        if (path == null) {
            return;
        }
        try {
            if (Files.deleteIfExists(path)) {
                log.info("Deleted stored file {}", url);
            }
        } catch (IOException e) {
            log.warn("Không thể xóa file {}: {}", url, e.getMessage());
        }
    }

    // ---------------------------------------------------------------- helpers

    private Path writeToFolder(InputStream in, String folder, String filename) throws IOException {
        Path dir = rootLocation.resolve(folder).normalize();
        Path target = dir.resolve(filename).normalize();
        if (!target.startsWith(rootLocation)) {
            throw new StorageException("Đường dẫn lưu file không hợp lệ");
        }
        Files.createDirectories(dir);
        Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
        return target;
    }

    private Path resolveManagedPath(String url) {
        if (!isManagedUrl(url)) {
            return null;
        }
        String relative = url.substring(properties.getPublicUrlPrefix().length() + 1);
        int queryIdx = relative.indexOf('?');
        if (queryIdx >= 0) {
            relative = relative.substring(0, queryIdx);
        }
        Path path = rootLocation.resolve(relative).normalize();
        return path.startsWith(rootLocation) ? path : null;
    }

    private String buildUrl(String folder, String filename) {
        return properties.getPublicUrlPrefix() + "/" + folder + "/" + filename;
    }

    private void validateFolder(String folder) {
        if (folder == null || !SAFE_FOLDER.matcher(folder).matches()) {
            throw new StorageException("Thư mục lưu trữ không hợp lệ");
        }
    }

    private static String extractExtension(String filename) {
        if (filename == null) return null;
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return null;
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static String safeName(String name) {
        if (name == null) return "file";
        String cleaned = name.replaceAll("[\\r\\n\\\\/]", "");
        return cleaned.length() > 80 ? cleaned.substring(0, 80) + "..." : cleaned;
    }

    /** Đọc magic bytes để xác thực nội dung thật của file (chống đổi đuôi file). */
    private static ImageType detectImageType(BufferedInputStream in) throws IOException {
        in.mark(16);
        byte[] header = in.readNBytes(12);
        in.reset();
        if (header.length < 4) return null;

        int b0 = header[0] & 0xFF, b1 = header[1] & 0xFF, b2 = header[2] & 0xFF, b3 = header[3] & 0xFF;
        if (b0 == 0xFF && b1 == 0xD8 && b2 == 0xFF) {
            return ImageType.JPEG;
        }
        if (b0 == 0x89 && b1 == 0x50 && b2 == 0x4E && b3 == 0x47) {
            return ImageType.PNG;
        }
        if (header.length >= 12
                && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P') {
            return ImageType.WEBP;
        }
        return null;
    }

    private enum ImageType {
        JPEG("jpg", "image/jpeg"),
        PNG("png", "image/png"),
        WEBP("webp", "image/webp");

        final String canonicalExtension;
        final String mimeType;

        ImageType(String canonicalExtension, String mimeType) {
            this.canonicalExtension = canonicalExtension;
            this.mimeType = mimeType;
        }

        boolean matchesExtension(String ext) {
            if (this == JPEG) return ext.equals("jpg") || ext.equals("jpeg");
            return canonicalExtension.equals(ext);
        }
    }
}
