package com.phonehub.storage;

import com.phonehub.config.StorageProperties;
import com.phonehub.exception.StorageException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class LocalFileStorageServiceTest {

    @TempDir
    Path tempDir;

    private LocalFileStorageService storageService;

    @BeforeEach
    void setUp() {
        StorageProperties props = new StorageProperties();
        props.setUploadDir(tempDir.toString());
        props.setPublicUrlPrefix("/uploads");
        props.setMaxFileSizeMb(5);
        props.setAllowedExtensions(List.of("jpg", "jpeg", "png", "webp"));

        storageService = new LocalFileStorageService(props);
        storageService.init();
    }

    @Test
    void storeValidPngAndDeleteSuccessfully() {
        byte[] pngHeader = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D};
        MockMultipartFile file = new MockMultipartFile("files", "phone.png", "image/png", pngHeader);

        StoredFile stored = storageService.store(file, "products");

        assertNotNull(stored);
        assertTrue(stored.url().startsWith("/uploads/products/"));
        assertTrue(stored.url().endsWith(".png"));
        assertEquals("image/png", stored.contentType());
        assertTrue(storageService.exists(stored.url()));

        storageService.delete(stored.url());
        assertFalse(storageService.exists(stored.url()));
    }

    @Test
    void storeValidWebpAndJpeg() {
        byte[] jpegBytes = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
        MockMultipartFile jpg = new MockMultipartFile("files", "photo.JPG", "image/jpeg", jpegBytes);
        StoredFile storedJpg = storageService.store(jpg, "reviews");
        assertTrue(storedJpg.url().startsWith("/uploads/reviews/"));
        assertTrue(storedJpg.url().endsWith(".jpg"));

        byte[] webpBytes = new byte[]{'R', 'I', 'F', 'F', 0x12, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P'};
        MockMultipartFile webp = new MockMultipartFile("files", "photo.webp", "image/webp", webpBytes);
        StoredFile storedWebp = storageService.store(webp, "products");
        assertTrue(storedWebp.url().endsWith(".webp"));
    }

    @Test
    void rejectSpoofedMagicBytesAndUnsupportedExtension() {
        MockMultipartFile fakeJpg = new MockMultipartFile("files", "malware.jpg", "image/jpeg", "not-an-image".getBytes());
        assertThrows(StorageException.class, () -> storageService.store(fakeJpg, "products"));

        MockMultipartFile exe = new MockMultipartFile("files", "virus.exe", "application/octet-stream", new byte[]{1, 2, 3, 4});
        assertThrows(StorageException.class, () -> storageService.store(exe, "products"));
    }

    @Test
    void rejectEmptyFileOversizedFileAndPathTraversalFolder() {
        MockMultipartFile empty = new MockMultipartFile("files", "empty.png", "image/png", new byte[0]);
        assertThrows(StorageException.class, () -> storageService.store(empty, "products"));

        byte[] tooBig = new byte[6 * 1024 * 1024];
        tooBig[0] = (byte) 0xFF;
        tooBig[1] = (byte) 0xD8;
        tooBig[2] = (byte) 0xFF;
        MockMultipartFile bigFile = new MockMultipartFile("files", "huge.jpg", "image/jpeg", tooBig);
        assertThrows(StorageException.class, () -> storageService.store(bigFile, "products"));

        byte[] jpegBytes = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0};
        MockMultipartFile valid = new MockMultipartFile("files", "ok.jpg", "image/jpeg", jpegBytes);
        assertThrows(StorageException.class, () -> storageService.store(valid, "../outside"));
    }
}
