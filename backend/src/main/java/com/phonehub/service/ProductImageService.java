package com.phonehub.service;

import com.phonehub.config.StorageProperties;
import com.phonehub.dto.ProductImageDto;
import com.phonehub.dto.ProductImageRequest;
import com.phonehub.entity.Product;
import com.phonehub.entity.ProductImage;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.OrderItemRepository;
import com.phonehub.repository.ProductImageRepository;
import com.phonehub.repository.ProductRepository;
import com.phonehub.storage.FileStorageService;
import com.phonehub.storage.StoredFile;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.regex.Pattern;

/**
 * Nghiệp vụ quản lý ảnh sản phẩm: upload, gắn vào sản phẩm, chọn ảnh đại diện, xóa và dọn file rác.
 * File vật lý chỉ bị xóa SAU KHI transaction commit thành công và khi không còn bản ghi nào tham chiếu.
 */
@Service
public class ProductImageService {

    private static final Logger log = LoggerFactory.getLogger(ProductImageService.class);
    private static final Pattern EXTERNAL_URL = Pattern.compile("^https?://[^\\s\"'<>]+$", Pattern.CASE_INSENSITIVE);
    public static final String PRODUCT_FOLDER = "products";
    public static final int MAX_IMAGES_PER_PRODUCT = 20;

    private final ProductRepository productRepository;
    private final ProductImageRepository productImageRepository;
    private final OrderItemRepository orderItemRepository;
    private final FileStorageService storageService;
    private final StorageProperties storageProperties;

    public ProductImageService(
            ProductRepository productRepository,
            ProductImageRepository productImageRepository,
            OrderItemRepository orderItemRepository,
            FileStorageService storageService,
            StorageProperties storageProperties
    ) {
        this.productRepository = productRepository;
        this.productImageRepository = productImageRepository;
        this.orderItemRepository = orderItemRepository;
        this.storageService = storageService;
        this.storageProperties = storageProperties;
    }

    // ------------------------------------------------------------------ upload chung

    /**
     * Lưu nhiều file. Nếu 1 file lỗi -> xóa các file đã lưu trong cùng lượt và ném lỗi (all-or-nothing).
     */
    public List<StoredFile> storeUploads(List<MultipartFile> files, String folder) {
        if (files == null || files.isEmpty()) {
            throw new BadRequestException("Vui lòng chọn ít nhất 1 ảnh để tải lên");
        }
        if (files.size() > storageProperties.getMaxFilesPerRequest()) {
            throw new BadRequestException("Chỉ được tải tối đa " + storageProperties.getMaxFilesPerRequest() + " ảnh mỗi lần");
        }

        List<StoredFile> stored = new ArrayList<>();
        try {
            for (MultipartFile file : files) {
                stored.add(storageService.store(file, folder));
            }
            return stored;
        } catch (RuntimeException ex) {
            stored.forEach(f -> storageService.delete(f.url()));
            throw ex;
        }
    }

    // ------------------------------------------------------------------ dùng trong form sản phẩm

    /**
     * Đồng bộ danh sách ảnh của sản phẩm theo request (thêm mới / giữ lại / xóa / sắp xếp / ảnh đại diện).
     * Phải được gọi bên trong transaction.
     */
    public void applyImages(Product product, List<ProductImageRequest> requests) {
        Map<String, ProductImageRequest> requested = new LinkedHashMap<>();
        for (ProductImageRequest req : requests) {
            String url = req.getUrl() == null ? "" : req.getUrl().trim();
            if (url.isEmpty()) continue;
            validateImageUrl(url);
            requested.putIfAbsent(url, req);
        }
        if (requested.isEmpty()) {
            throw new BadRequestException("Vui lòng tải lên ít nhất 1 ảnh sản phẩm");
        }
        if (requested.size() > MAX_IMAGES_PER_PRODUCT) {
            throw new BadRequestException("Mỗi sản phẩm tối đa " + MAX_IMAGES_PER_PRODUCT + " ảnh");
        }

        Set<String> removedUrls = new HashSet<>();
        product.getImages().removeIf(img -> {
            boolean remove = !requested.containsKey(img.getUrl());
            if (remove) removedUrls.add(img.getUrl());
            return remove;
        });

        Map<String, ProductImage> current = new HashMap<>();
        product.getImages().forEach(img -> current.put(img.getUrl(), img));

        int order = 0;
        for (Map.Entry<String, ProductImageRequest> entry : requested.entrySet()) {
            ProductImageRequest req = entry.getValue();
            ProductImage img = current.get(entry.getKey());
            if (img == null) {
                img = new ProductImage();
                img.setUrl(entry.getKey());
                product.addImage(img);
            }
            img.setColor(normalizeColor(req.getColor()));
            img.setThumbnail(req.isThumbnail());
            img.setSortOrder(order++);
        }

        product.getImages().sort(Comparator.comparingInt(ProductImage::getSortOrder));
        product.syncThumbnail();
        scheduleCleanup(removedUrls);
    }

    // ------------------------------------------------------------------ API theo từng sản phẩm

    @Transactional
    public void uploadToProduct(Long productId, List<MultipartFile> files, String color) {
        Product product = findProduct(productId);
        if (product.getImages().size() + (files == null ? 0 : files.size()) > MAX_IMAGES_PER_PRODUCT) {
            throw new BadRequestException("Mỗi sản phẩm tối đa " + MAX_IMAGES_PER_PRODUCT + " ảnh");
        }

        List<StoredFile> stored = storeUploads(files, PRODUCT_FOLDER);
        registerRollbackCleanup(stored.stream().map(StoredFile::url).toList());

        int nextOrder = product.getImages().stream().mapToInt(ProductImage::getSortOrder).max().orElse(-1) + 1;
        for (StoredFile file : stored) {
            product.addImage(new ProductImage(file.url(), normalizeColor(color), false, nextOrder++));
        }
        product.syncThumbnail();
        productRepository.save(product);
    }

    @Transactional
    public void deleteImage(Long productId, Long imageId) {
        Product product = findProduct(productId);
        ProductImage image = productImageRepository.findByIdAndProductId(imageId, productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ảnh"));

        if (product.getImages().size() <= 1) {
            throw new BadRequestException("Sản phẩm phải có ít nhất 1 ảnh. Hãy tải ảnh mới trước khi xóa ảnh này.");
        }

        product.getImages().removeIf(img -> img.getId().equals(image.getId()));
        product.syncThumbnail();
        productRepository.save(product);
        scheduleCleanup(List.of(image.getUrl()));
    }

    @Transactional
    public void setThumbnail(Long productId, Long imageId) {
        Product product = findProduct(productId);
        ProductImage target = product.getImages().stream()
                .filter(img -> img.getId().equals(imageId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ảnh"));

        product.getImages().forEach(img -> img.setThumbnail(img == target));
        product.syncThumbnail();
        productRepository.save(product);
    }

    // ------------------------------------------------------------------ dọn file

    /** Xóa file của sản phẩm khi xóa sản phẩm (chỉ chạy sau commit). */
    public void scheduleCleanupForProduct(Product product) {
        scheduleCleanup(product.getImages().stream().map(ProductImage::getUrl).toList());
    }

    public void scheduleCleanup(Collection<String> urls) {
        List<String> candidates = urls.stream().filter(storageService::isManagedUrl).distinct().toList();
        if (candidates.isEmpty()) return;

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    candidates.forEach(ProductImageService.this::deleteIfUnused);
                }
            });
        } else {
            candidates.forEach(this::deleteIfUnused);
        }
    }

    private void registerRollbackCleanup(List<String> urls) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) {
                    urls.forEach(storageService::delete);
                }
            }
        });
    }

    private void deleteIfUnused(String url) {
        try {
            if (productImageRepository.existsByUrl(url)) return;
            if (orderItemRepository.existsByProductThumbnail(url)) return;
            storageService.delete(url);
        } catch (Exception e) {
            log.warn("Bỏ qua dọn file {}: {}", url, e.getMessage());
        }
    }

    // ------------------------------------------------------------------ helpers

    public ProductImageDto toDto(ProductImage img) {
        return new ProductImageDto(img.getId(), img.getUrl(), img.getColor(), img.isThumbnail(), img.getSortOrder());
    }

    private void validateImageUrl(String url) {
        if (storageService.isManagedUrl(url)) {
            if (!storageService.exists(url)) {
                throw new BadRequestException("Một ảnh không còn tồn tại trên máy chủ, vui lòng tải lên lại");
            }
            return;
        }
        if (!EXTERNAL_URL.matcher(url).matches()) {
            throw new BadRequestException("Đường dẫn ảnh không hợp lệ: " + (url.length() > 60 ? url.substring(0, 60) + "..." : url));
        }
    }

    private Product findProduct(Long productId) {
        return productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + productId));
    }

    private static String normalizeColor(String color) {
        if (color == null) return null;
        String trimmed = color.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
