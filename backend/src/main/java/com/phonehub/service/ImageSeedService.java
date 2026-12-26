package com.phonehub.service;

import com.phonehub.entity.Product;
import com.phonehub.entity.ProductImage;
import com.phonehub.repository.ProductRepository;
import com.phonehub.storage.FileStorageService;
import com.phonehub.storage.StoredFile;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Nạp ảnh mẫu & chuyển đổi dữ liệu ảnh cũ.
 *
 * Ảnh mẫu được đóng gói trong classpath:seed-images/products/{slug}-{n}.{ext}
 * và được COPY vào storage (uploads/products/...) qua FileStorageService khi seed,
 * nên DB chỉ chứa URL do storage quản lý - không có đường dẫn ảnh nào bị fix cứng trong code.
 */
@Service
public class ImageSeedService {

    private static final Logger log = LoggerFactory.getLogger(ImageSeedService.class);
    private static final String SEED_LOCATION = "classpath*:seed-images/products/";
    private static final String LEGACY_STATIC_PREFIX = "/phones/";
    private static final String LEGACY_TABLE = "legacy_product_images";

    private final FileStorageService storageService;
    private final ProductRepository productRepository;
    private final JdbcTemplate jdbcTemplate;
    private final PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();

    public ImageSeedService(FileStorageService storageService, ProductRepository productRepository, JdbcTemplate jdbcTemplate) {
        this.storageService = storageService;
        this.productRepository = productRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Gắn ảnh mẫu theo quy ước tên file {slug}-1.svg, {slug}-2.svg ... (ảnh số nhỏ nhất làm ảnh đại diện).
     *
     * @return số ảnh đã gắn
     */
    public int attachSeedImages(Product product) {
        if (product.getSlug() == null) return 0;
        Pattern pattern = Pattern.compile("^" + Pattern.quote(product.getSlug()) + "-(\\d+)\\.[a-zA-Z0-9]+$");

        List<Resource> matched = new ArrayList<>();
        try {
            for (Resource res : resolver.getResources(SEED_LOCATION + product.getSlug() + "-*.*")) {
                if (res.getFilename() != null && pattern.matcher(res.getFilename()).matches()) {
                    matched.add(res);
                }
            }
        } catch (IOException e) {
            log.warn("Không đọc được ảnh mẫu cho {}: {}", product.getSlug(), e.getMessage());
            return 0;
        }

        matched.sort(Comparator.comparingInt(r -> {
            var m = pattern.matcher(Objects.requireNonNull(r.getFilename()));
            return m.matches() ? Integer.parseInt(m.group(1)) : Integer.MAX_VALUE;
        }));

        int order = product.getImages().size();
        for (Resource res : matched) {
            try {
                StoredFile stored = storageService.storeTrusted(res.getInputStream(), res.getFilename(), ProductImageService.PRODUCT_FOLDER);
                product.addImage(new ProductImage(stored.url(), null, order == 0, order));
                order++;
            } catch (IOException e) {
                log.warn("Bỏ qua ảnh mẫu {}: {}", res.getFilename(), e.getMessage());
            }
        }
        product.syncThumbnail();
        return matched.size();
    }

    /**
     * Chuyển dữ liệu ảnh của phiên bản cũ sang bảng product_images mới:
     *  - Link ảnh tĩnh cũ (/phones/...) -> thay bằng ảnh mẫu được copy vào storage.
     *  - Link ảnh ngoài (http/https) do Admin nhập trước đây -> giữ nguyên.
     */
    @Transactional
    public void migrateLegacyImages() {
        try {
            jdbcTemplate.execute("UPDATE products SET version = 0 WHERE version IS NULL");
            jdbcTemplate.execute("UPDATE product_variants SET version = 0 WHERE version IS NULL");
        } catch (Exception ignored) {
            // ignore on fresh schema
        }
        Map<Long, List<String>> legacy = loadLegacyRows();
        int migrated = 0;

        for (Product product : productRepository.findAll()) {
            boolean usesLegacyStatic = isLegacyStatic(product.getThumbnail())
                    || legacy.getOrDefault(product.getId(), List.of()).stream().anyMatch(this::isLegacyStatic);

            if (!product.getImages().isEmpty()) {
                if (isLegacyStatic(product.getThumbnail())) {
                    product.syncThumbnail();
                    migrated++;
                }
                continue;
            }

            LinkedHashSet<String> externalUrls = new LinkedHashSet<>();
            String thumb = product.getThumbnail();
            if (thumb != null && !thumb.isBlank() && !isLegacyStatic(thumb)) {
                externalUrls.add(thumb.trim());
            }
            legacy.getOrDefault(product.getId(), List.of()).stream()
                    .filter(u -> u != null && !u.isBlank() && !isLegacyStatic(u))
                    .forEach(u -> externalUrls.add(u.trim()));

            if (usesLegacyStatic || externalUrls.isEmpty()) {
                attachSeedImages(product);
            }
            int order = product.getImages().size();
            for (String url : externalUrls) {
                product.addImage(new ProductImage(url, null, false, order++));
            }
            product.syncThumbnail();
            productRepository.save(product);
            if (!product.getImages().isEmpty()) {
                migrated++;
            }
        }

        if (migrated > 0) {
            log.info("Migrated images for {} product(s) to the new product_images table.", migrated);
        }
    }

    /**
     * Hoàn tất migration (chạy ngoài transaction JPA vì có câu lệnh DDL):
     * cập nhật ảnh snapshot của đơn hàng cũ và xóa bảng legacy.
     */
    public void finalizeLegacyMigration() {
        try {
            int updated = jdbcTemplate.update(
                    "UPDATE order_items oi JOIN products p ON p.id = oi.product_id " +
                            "SET oi.product_thumbnail = p.thumbnail " +
                            "WHERE oi.product_thumbnail LIKE ? AND p.thumbnail <> ''",
                    LEGACY_STATIC_PREFIX + "%");
            if (updated > 0) {
                log.info("Updated {} order item thumbnail(s) to managed storage URLs.", updated);
            }
            if (legacyTableExists()) {
                jdbcTemplate.execute("DROP TABLE " + LEGACY_TABLE);
                log.info("Dropped legacy table {}", LEGACY_TABLE);
            }
        } catch (Exception e) {
            log.warn("Không thể hoàn tất migration ảnh cũ: {}", e.getMessage());
        }
    }

    private Map<Long, List<String>> loadLegacyRows() {
        Map<Long, List<String>> result = new HashMap<>();
        if (!legacyTableExists()) return result;
        jdbcTemplate.query("SELECT product_id, image_url FROM " + LEGACY_TABLE, rs -> {
            result.computeIfAbsent(rs.getLong("product_id"), k -> new ArrayList<>()).add(rs.getString("image_url"));
        });
        return result;
    }

    private boolean legacyTableExists() {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
                Integer.class, LEGACY_TABLE);
        return count != null && count > 0;
    }

    private boolean isLegacyStatic(String url) {
        return url != null && url.startsWith(LEGACY_STATIC_PREFIX);
    }
}
