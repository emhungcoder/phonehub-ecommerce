package com.phonehub.service;

import com.phonehub.dto.BrandDto;
import com.phonehub.dto.BrandRequest;
import com.phonehub.entity.Brand;
import com.phonehub.entity.Product;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.BrandRepository;
import com.phonehub.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.*;

@Service
public class BrandService {

    private final BrandRepository brandRepository;
    private final ProductRepository productRepository;
    private final ActivityLogService activityLogService;

    public BrandService(BrandRepository brandRepository, ProductRepository productRepository) {
        this(brandRepository, productRepository, null);
    }

    @Autowired
    public BrandService(
            BrandRepository brandRepository,
            ProductRepository productRepository,
            ActivityLogService activityLogService
    ) {
        this.brandRepository = brandRepository;
        this.productRepository = productRepository;
        this.activityLogService = activityLogService;
    }

    @Transactional(readOnly = true)
    public List<BrandDto> getPublicBrands(String type) {
        List<Brand> brands = brandRepository.findByActiveTrueOrderBySortOrderAscNameAsc();
        Map<String, long[]> counts = computeBrandProductCounts();
        return brands.stream()
                .filter(b -> matchesType(b, type))
                .map(b -> toDto(b, counts.getOrDefault(b.getName().toLowerCase(Locale.ROOT), new long[]{0, 0})))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BrandDto> getAllBrandsAdmin(String type, String keyword) {
        String kw = keyword != null ? keyword.trim().toLowerCase(Locale.ROOT) : "";
        List<Brand> brands = brandRepository.findAllByOrderBySortOrderAscNameAsc();
        Map<String, long[]> counts = computeBrandProductCounts();
        return brands.stream()
                .filter(b -> {
                    if (type == null || type.isBlank() || "ALL".equalsIgnoreCase(type)) return true;
                    if ("EXACT_BOTH".equalsIgnoreCase(type)) return b.getType() == Brand.BrandType.BOTH;
                    return matchesType(b, type);
                })
                .filter(b -> kw.isEmpty()
                        || b.getName().toLowerCase(Locale.ROOT).contains(kw)
                        || (b.getTagline() != null && b.getTagline().toLowerCase(Locale.ROOT).contains(kw)))
                .map(b -> toDto(b, counts.getOrDefault(b.getName().toLowerCase(Locale.ROOT), new long[]{0, 0})))
                .toList();
    }

    @Transactional
    public BrandDto createBrand(BrandRequest req) {
        String cleanName = req.getName().trim();
        if (brandRepository.existsByNameIgnoreCase(cleanName)) {
            throw new BadRequestException("Thương hiệu '" + cleanName + "' đã tồn tại");
        }

        Brand brand = new Brand();
        brand.setName(cleanName);
        brand.setSlug(generateUniqueSlug(cleanName, null));
        brand.setType(req.getType() != null ? req.getType() : Brand.BrandType.PHONE);
        brand.setTagline(req.getTagline() != null ? req.getTagline().trim() : null);
        brand.setLogoUrl(req.getLogoUrl() != null && !req.getLogoUrl().isBlank() ? req.getLogoUrl().trim() : null);
        brand.setSortOrder(req.getSortOrder() != null ? req.getSortOrder() : 0);
        brand.setActive(req.isActive());

        Brand saved = brandRepository.save(brand);
        logActivity("CREATE_BRAND", String.valueOf(saved.getId()),
                "Thêm thương hiệu \"" + saved.getName() + "\" (" + saved.getType() + ")",
                saved.getTagline());
        return toDto(saved, new long[]{0, 0});
    }

    @Transactional
    public BrandDto updateBrand(Long id, BrandRequest req) {
        Brand brand = brandRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thương hiệu với ID: " + id));

        String oldName = brand.getName();
        String newName = req.getName().trim();

        brandRepository.findByNameIgnoreCase(newName)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new BadRequestException("Tên thương hiệu '" + newName + "' đã được sử dụng");
                });

        brand.setName(newName);
        brand.setSlug(generateUniqueSlug(newName, id));
        brand.setType(req.getType() != null ? req.getType() : brand.getType());
        brand.setTagline(req.getTagline() != null ? req.getTagline().trim() : null);
        brand.setLogoUrl(req.getLogoUrl() != null && !req.getLogoUrl().isBlank() ? req.getLogoUrl().trim() : null);
        brand.setSortOrder(req.getSortOrder() != null ? req.getSortOrder() : 0);
        brand.setActive(req.isActive());

        Brand saved = brandRepository.save(brand);

        // If brand was renamed, synchronize existing products so no products become orphaned
        int syncedProducts = 0;
        if (!oldName.equalsIgnoreCase(newName)) {
            List<Product> linkedProducts = productRepository.findByBrandIgnoreCase(oldName);
            for (Product p : linkedProducts) {
                p.setBrand(newName);
            }
            if (!linkedProducts.isEmpty()) {
                productRepository.saveAll(linkedProducts);
                syncedProducts = linkedProducts.size();
            }
        }

        String details = syncedProducts > 0
                ? "Đổi tên " + oldName + " -> " + newName + " (đã đồng bộ " + syncedProducts + " sản phẩm)"
                : "Loại: " + saved.getType() + " | Trạng thái: " + (saved.isActive() ? "Đang hoạt động" : "Đang ẩn");
        logActivity("UPDATE_BRAND", String.valueOf(saved.getId()),
                "Cập nhật thương hiệu \"" + saved.getName() + "\"", details);

        Map<String, long[]> counts = computeBrandProductCounts();
        return toDto(saved, counts.getOrDefault(saved.getName().toLowerCase(Locale.ROOT), new long[]{0, 0}));
    }

    @Transactional
    public BrandDto toggleActive(Long id) {
        Brand brand = brandRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thương hiệu với ID: " + id));
        brand.setActive(!brand.isActive());
        Brand saved = brandRepository.save(brand);
        logActivity("UPDATE_BRAND", String.valueOf(saved.getId()),
                (saved.isActive() ? "Hiện" : "Ẩn") + " thương hiệu \"" + saved.getName() + "\"", null);
        Map<String, long[]> counts = computeBrandProductCounts();
        return toDto(saved, counts.getOrDefault(saved.getName().toLowerCase(Locale.ROOT), new long[]{0, 0}));
    }

    @Transactional
    public void deleteBrand(Long id) {
        Brand brand = brandRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thương hiệu với ID: " + id));

        long linkedCount = productRepository.countByBrandIgnoreCase(brand.getName());
        if (linkedCount > 0) {
            throw new BadRequestException(
                    "Không thể xóa thương hiệu \"" + brand.getName() + "\" vì vẫn còn " + linkedCount
                            + " sản phẩm đang thuộc hãng này. Hãy chuyển hãng cho sản phẩm hoặc chọn Ẩn thương hiệu."
            );
        }

        String name = brand.getName();
        brandRepository.delete(brand);
        logActivity("DELETE_BRAND", String.valueOf(id), "Xóa thương hiệu \"" + name + "\"", null);
    }

    private boolean matchesType(Brand b, String type) {
        if (type == null || type.isBlank() || "ALL".equalsIgnoreCase(type)) return true;
        if ("PHONE".equalsIgnoreCase(type)) return b.supportsPhones();
        if ("ACCESSORY".equalsIgnoreCase(type)) return b.supportsAccessories();
        if ("BOTH".equalsIgnoreCase(type)) return b.getType() == Brand.BrandType.BOTH;
        return true;
    }

    private Map<String, long[]> computeBrandProductCounts() {
        Map<String, long[]> map = new HashMap<>();
        for (Product p : productRepository.findAll()) {
            if (p.getBrand() == null || p.getBrand().isBlank()) continue;
            String key = p.getBrand().trim().toLowerCase(Locale.ROOT);
            long[] arr = map.computeIfAbsent(key, k -> new long[]{0, 0});
            if (p.getCategory() == null || "PHONE".equalsIgnoreCase(p.getCategory())) {
                arr[0]++;
            } else {
                arr[1]++;
            }
        }
        return map;
    }

    private String generateUniqueSlug(String name, Long excludeId) {
        String normalized = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        String base = normalized.isBlank() ? "brand" : normalized;
        String candidate = base;
        int suffix = 2;
        while (true) {
            Optional<Brand> existing = brandRepository.findByNameIgnoreCase(name);
            if (!brandRepository.existsBySlug(candidate)
                    || (excludeId != null && existing.isPresent() && existing.get().getId().equals(excludeId))) {
                return candidate;
            }
            candidate = base + "-" + suffix++;
        }
    }

    private void logActivity(String action, String targetId, String summary, String details) {
        if (activityLogService != null) {
            activityLogService.logCurrent(action, "BRAND", targetId, summary, details);
        }
    }

    private BrandDto toDto(Brand b, long[] counts) {
        long phones = counts[0];
        long accs = counts[1];
        return new BrandDto(
                b.getId(),
                b.getName(),
                b.getSlug(),
                b.getType().name(),
                b.getTagline(),
                b.getLogoUrl(),
                b.getSortOrder() != null ? b.getSortOrder() : 0,
                b.isActive(),
                phones,
                accs,
                phones + accs,
                b.getCreatedAt()
        );
    }
}
