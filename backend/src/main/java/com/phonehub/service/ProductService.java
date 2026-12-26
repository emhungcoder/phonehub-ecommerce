package com.phonehub.service;

import com.phonehub.dto.BrandOverviewDto;
import com.phonehub.dto.BulkProductActionRequest;
import com.phonehub.dto.PageResponse;
import com.phonehub.dto.ProductDto;
import com.phonehub.dto.ProductRequest;
import com.phonehub.dto.ProductVariantDto;
import com.phonehub.entity.Brand;
import com.phonehub.entity.Product;
import com.phonehub.entity.ProductImage;
import com.phonehub.entity.ProductVariant;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.BrandRepository;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.ProductSpecifications;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductImageService productImageService;
    private final PriceAlertService priceAlertService;
    private final ActivityLogService activityLogService;
    private final BrandRepository brandRepository;

    public ProductService(
            ProductRepository productRepository,
            ProductImageService productImageService,
            PriceAlertService priceAlertService
    ) {
        this(productRepository, productImageService, priceAlertService, null, null);
    }

    public ProductService(
            ProductRepository productRepository,
            ProductImageService productImageService,
            PriceAlertService priceAlertService,
            ActivityLogService activityLogService
    ) {
        this(productRepository, productImageService, priceAlertService, activityLogService, null);
    }

    @Autowired
    public ProductService(
            ProductRepository productRepository,
            ProductImageService productImageService,
            PriceAlertService priceAlertService,
            ActivityLogService activityLogService,
            BrandRepository brandRepository
    ) {
        this.productRepository = productRepository;
        this.productImageService = productImageService;
        this.priceAlertService = priceAlertService;
        this.activityLogService = activityLogService;
        this.brandRepository = brandRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductDto> getProducts(
            String keyword,
            String brand,
            String category,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            String ram,
            String storage,
            Boolean flashSale,
            Boolean featured,
            String sortBy,
            int page,
            int size,
            boolean activeOnly
    ) {
        Sort sort = resolveSort(sortBy);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 48), sort);
        Specification<Product> spec = ProductSpecifications.withFilters(
                keyword, brand, category, minPrice, maxPrice, ram, storage, flashSale, featured, activeOnly
        );

        Page<Product> productPage = productRepository.findAll(spec, pageable);
        List<ProductDto> content = productPage.getContent().stream().map(this::toDto).toList();

        return new PageResponse<>(
                content,
                productPage.getNumber(),
                productPage.getSize(),
                productPage.getTotalElements(),
                productPage.getTotalPages(),
                productPage.isLast()
        );
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getSearchSuggestions(String keyword) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return List.of();
        }
        String q = keyword.trim();
        return productRepository
                .findTop6ByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndBrandContainingIgnoreCase(q, q)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getFlashSaleProducts() {
        return getFlashSaleProducts(null);
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getFlashSaleProducts(String category) {
        List<Product> items;
        if ("PHONE".equalsIgnoreCase(category)) {
            items = productRepository.findTop8ByActiveTrueAndFlashSaleTrueAndCategoryOrderByDiscountPercentDesc("PHONE");
        } else if ("ACCESSORY".equalsIgnoreCase(category)) {
            items = productRepository.findTop8ByActiveTrueAndFlashSaleTrueAndCategoryNotOrderByDiscountPercentDesc("PHONE");
        } else {
            items = productRepository.findTop8ByActiveTrueAndFlashSaleTrueOrderByDiscountPercentDesc();
        }
        return items.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getFeaturedProducts() {
        return getFeaturedProducts(null);
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getFeaturedProducts(String category) {
        List<Product> items;
        if ("PHONE".equalsIgnoreCase(category)) {
            items = productRepository.findTop8ByActiveTrueAndFeaturedTrueAndCategoryOrderBySoldCountDesc("PHONE");
        } else if ("ACCESSORY".equalsIgnoreCase(category)) {
            items = productRepository.findTop8ByActiveTrueAndFeaturedTrueAndCategoryNotOrderBySoldCountDesc("PHONE");
        } else {
            items = productRepository.findTop8ByActiveTrueAndFeaturedTrueOrderBySoldCountDesc();
        }
        return items.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<String> getBrands() {
        java.util.LinkedHashSet<String> names = new java.util.LinkedHashSet<>();
        if (brandRepository != null) {
            brandRepository.findByActiveTrueOrderBySortOrderAscNameAsc()
                    .forEach(b -> names.add(b.getName()));
        }
        names.addAll(productRepository.findDistinctActiveBrands());
        return new ArrayList<>(names);
    }

    @Transactional(readOnly = true)
    public List<BrandOverviewDto> getBrandsOverview() {
        List<Product> activeProducts = productRepository.findAll(
                ProductSpecifications.withFilters(null, null, null, null, null, null, null, null, null, true)
        );
        java.util.Map<String, List<Product>> byBrand = new java.util.LinkedHashMap<>();
        for (Product p : activeProducts) {
            if (p.getBrand() == null || p.getBrand().isBlank()) continue;
            byBrand.computeIfAbsent(p.getBrand().trim(), k -> new ArrayList<>()).add(p);
        }

        java.util.Map<String, Brand> managedByLower = new java.util.LinkedHashMap<>();
        if (brandRepository != null) {
            for (Brand b : brandRepository.findByActiveTrueOrderBySortOrderAscNameAsc()) {
                managedByLower.put(b.getName().toLowerCase(Locale.ROOT), b);
                boolean exists = byBrand.keySet().stream().anyMatch(k -> k.equalsIgnoreCase(b.getName()));
                if (!exists) {
                    byBrand.put(b.getName(), List.of());
                }
            }
        }

        return byBrand.entrySet().stream()
                .map(entry -> {
                    String brandName = entry.getKey();
                    List<Product> list = entry.getValue();
                    Brand managed = managedByLower.get(brandName.toLowerCase(Locale.ROOT));

                    BigDecimal minPrice = list.stream()
                            .map(Product::getPrice)
                            .filter(java.util.Objects::nonNull)
                            .min(BigDecimal::compareTo)
                            .orElse(BigDecimal.ZERO);
                    List<String> categories = list.stream()
                            .map(p -> p.getCategory() != null ? p.getCategory().toUpperCase(Locale.ROOT) : "PHONE")
                            .distinct()
                            .toList();
                    boolean hasPhones = categories.contains("PHONE")
                            || (list.isEmpty() && managed != null && managed.supportsPhones());
                    boolean hasAccessories = categories.stream().anyMatch(c -> !"PHONE".equals(c))
                            || (list.isEmpty() && managed != null && managed.supportsAccessories());
                    String sampleThumb = (managed != null && managed.getLogoUrl() != null && !managed.getLogoUrl().isBlank())
                            ? managed.getLogoUrl()
                            : list.stream()
                                    .map(Product::getThumbnail)
                                    .filter(t -> t != null && !t.isBlank())
                                    .findFirst()
                                    .orElse("");
                    return new BrandOverviewDto(
                            brandName,
                            list.size(),
                            minPrice,
                            categories,
                            sampleThumb,
                            hasPhones,
                            hasAccessories
                    );
                })
                .sorted(java.util.Comparator
                        .comparing(BrandOverviewDto::hasPhones).reversed()
                        .thenComparing(BrandOverviewDto::productCount, java.util.Comparator.reverseOrder())
                        .thenComparing(BrandOverviewDto::brand))
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductDto getProductById(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + id));
        return toDto(product);
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getRelatedProducts(Long productId) {
        Product current = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + productId));

        Specification<Product> spec = ProductSpecifications.withFilters(
                null, current.getBrand(), current.getCategory(), null, null, null, null, null, null, true
        );
        List<Product> sameBrand = productRepository.findAll(spec, PageRequest.of(0, 5, Sort.by("soldCount").descending()))
                .getContent()
                .stream()
                .filter(p -> !p.getId().equals(productId))
                .limit(4)
                .toList();

        if (sameBrand.size() >= 4) {
            return sameBrand.stream().map(this::toDto).toList();
        }

        List<Product> result = new ArrayList<>(sameBrand);
        boolean isPhone = current.getCategory() == null || "PHONE".equalsIgnoreCase(current.getCategory());
        List<Product> fallback = isPhone
                ? productRepository.findTop8ByActiveTrueAndFeaturedTrueAndCategoryOrderBySoldCountDesc("PHONE")
                : productRepository.findTop8ByActiveTrueAndFeaturedTrueAndCategoryNotOrderBySoldCountDesc("PHONE");
        for (Product p : fallback) {
            if (result.size() >= 4) break;
            if (!p.getId().equals(productId) && result.stream().noneMatch(r -> r.getId().equals(p.getId()))) {
                result.add(p);
            }
        }
        return result.stream().map(this::toDto).toList();
    }

    @Transactional
    public ProductDto createProduct(ProductRequest request) {
        Product product = new Product();
        applyRequest(product, request);
        product.setSlug(generateUniqueSlug(request.getName(), null));
        if (product.getRating() == null) {
            product.setRating(4.8);
        }
        if (product.getReviewCount() == null) {
            product.setReviewCount(0);
        }
        product.recalculateDiscount();
        Product saved = productRepository.save(product);
        priceAlertService.recordPriceChange(saved);
        logActivity("CREATE_PRODUCT", String.valueOf(saved.getId()),
                "Thêm sản phẩm mới \"" + saved.getName() + "\" (" + saved.getCategory() + ")",
                "Hãng: " + saved.getBrand() + " | Giá: " + saved.getPrice() + " | Kho: " + saved.getStock());
        return toDto(saved);
    }

    @Transactional
    public ProductDto updateProduct(Long id, ProductRequest request) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + id));
        BigDecimal oldPrice = product.getPrice();
        applyRequest(product, request);
        product.setSlug(generateUniqueSlug(request.getName(), product.getId()));
        product.recalculateDiscount();
        Product saved = productRepository.save(product);

        if (oldPrice == null || saved.getPrice().compareTo(oldPrice) != 0) {
            priceAlertService.recordPriceChange(saved);
        }
        if (oldPrice != null && saved.getPrice().compareTo(oldPrice) < 0) {
            priceAlertService.checkAndNotifyPriceDrops(saved.getId(), saved.getName(), saved.getPrice());
        }
        logActivity("UPDATE_PRODUCT", String.valueOf(saved.getId()),
                "Cập nhật sản phẩm \"" + saved.getName() + "\"",
                "Giá: " + oldPrice + " -> " + saved.getPrice() + " | Kho: " + saved.getStock());
        return toDto(saved);
    }

    @Transactional
    public void deleteProduct(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + id));
        String name = product.getName();
        productImageService.scheduleCleanupForProduct(product);
        productRepository.delete(product);
        logActivity("DELETE_PRODUCT", String.valueOf(id), "Xóa sản phẩm \"" + name + "\"", null);
    }

    @Transactional
    public Map<String, Object> bulkAction(BulkProductActionRequest req) {
        List<Product> products = productRepository.findAllById(req.getProductIds());
        if (products.isEmpty()) {
            throw new ResourceNotFoundException("Không tìm thấy sản phẩm nào trong danh sách chọn");
        }

        String action = req.getAction().trim().toUpperCase(Locale.ROOT);
        int count = products.size();
        String humanSummary;

        switch (action) {
            case "DELETE" -> {
                for (Product p : products) {
                    productImageService.scheduleCleanupForProduct(p);
                }
                productRepository.deleteAll(products);
                humanSummary = "Xóa hàng loạt " + count + " sản phẩm";
            }
            case "SET_FLASH_SALE" -> {
                products.forEach(p -> p.setFlashSale(true));
                productRepository.saveAll(products);
                humanSummary = "Bật Flash Sale cho " + count + " sản phẩm";
            }
            case "UNSET_FLASH_SALE" -> {
                products.forEach(p -> p.setFlashSale(false));
                productRepository.saveAll(products);
                humanSummary = "Tắt Flash Sale cho " + count + " sản phẩm";
            }
            case "SET_FEATURED" -> {
                products.forEach(p -> p.setFeatured(true));
                productRepository.saveAll(products);
                humanSummary = "Đánh dấu Nổi bật cho " + count + " sản phẩm";
            }
            case "UNSET_FEATURED" -> {
                products.forEach(p -> p.setFeatured(false));
                productRepository.saveAll(products);
                humanSummary = "Bỏ Nổi bật cho " + count + " sản phẩm";
            }
            case "ACTIVATE" -> {
                products.forEach(p -> p.setActive(true));
                productRepository.saveAll(products);
                humanSummary = "Mở bán lại " + count + " sản phẩm";
            }
            case "DEACTIVATE" -> {
                products.forEach(p -> p.setActive(false));
                productRepository.saveAll(products);
                humanSummary = "Ẩn kinh doanh " + count + " sản phẩm";
            }
            case "ADJUST_STOCK" -> {
                int delta = req.getValue() != null ? req.getValue() : 0;
                for (Product p : products) {
                    int next = Math.max(0, p.getStock() + delta);
                    p.setStock(next);
                    if (p.getVariants() != null && p.getVariants().size() == 1) {
                        p.getVariants().get(0).setStock(next);
                    }
                }
                productRepository.saveAll(products);
                humanSummary = "Điều chỉnh tồn kho (" + (delta >= 0 ? "+" : "") + delta + ") cho " + count + " sản phẩm";
            }
            case "SET_STOCK" -> {
                if (req.getValue() == null || req.getValue() < 0) {
                    throw new BadRequestException("Số lượng tồn kho phải >= 0");
                }
                int val = req.getValue();
                for (Product p : products) {
                    p.setStock(val);
                    if (p.getVariants() != null && p.getVariants().size() == 1) {
                        p.getVariants().get(0).setStock(val);
                    }
                }
                productRepository.saveAll(products);
                humanSummary = "Đặt tồn kho = " + val + " cho " + count + " sản phẩm";
            }
            case "APPLY_DISCOUNT_PERCENT" -> {
                if (req.getValue() == null || req.getValue() < 1 || req.getValue() > 70) {
                    throw new BadRequestException("Mức giảm giá phải từ 1% đến 70%");
                }
                int pct = req.getValue();
                BigDecimal multiplier = BigDecimal.valueOf(100 - pct).divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
                for (Product p : products) {
                    BigDecimal orig = p.getOriginalPrice() != null && p.getOriginalPrice().compareTo(BigDecimal.ZERO) > 0
                            ? p.getOriginalPrice() : p.getPrice();
                    BigDecimal nextPrice = orig.multiply(multiplier)
                            .divide(BigDecimal.valueOf(10_000L), 0, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(10_000L));
                    if (nextPrice.compareTo(BigDecimal.valueOf(10_000L)) < 0) {
                        nextPrice = BigDecimal.valueOf(10_000L);
                    }
                    BigDecimal oldPrice = p.getPrice();
                    p.setOriginalPrice(orig);
                    p.setPrice(nextPrice);
                    p.recalculateDiscount();
                    if (oldPrice != null && nextPrice.compareTo(oldPrice) < 0) {
                        priceAlertService.recordPriceChange(p);
                        priceAlertService.checkAndNotifyPriceDrops(p.getId(), p.getName(), nextPrice);
                    }
                }
                productRepository.saveAll(products);
                humanSummary = "Áp dụng giảm giá -" + pct + "% cho " + count + " sản phẩm";
            }
            default -> throw new BadRequestException("Thao tác hàng loạt không hợp lệ: " + action);
        }

        String names = products.stream().map(Product::getName).limit(8).reduce((a, b) -> a + ", " + b).orElse("");
        logActivity("BULK_PRODUCT_ACTION", "BULK(" + count + ")", humanSummary, "Danh sách: " + names);
        return Map.of("affectedCount", count, "message", humanSummary);
    }

    private void logActivity(String action, String targetId, String summary, String details) {
        if (activityLogService != null) {
            activityLogService.logCurrent(action, "PRODUCT", targetId, summary, details);
        }
    }

    private void applyRequest(Product product, ProductRequest request) {
        product.setName(request.getName().trim());
        product.setBrand(request.getBrand().trim());
        product.setCategory(request.getCategory() != null && !request.getCategory().isBlank()
                ? request.getCategory().trim().toUpperCase(Locale.ROOT) : "PHONE");
        product.setPrice(request.getPrice());
        product.setOriginalPrice(request.getOriginalPrice());
        product.setStock(request.getStock());
        productImageService.applyImages(product, request.getImages());

        product.setDescription(request.getDescription());
        product.setRam(request.getRam());
        product.setStorage(request.getStorage());
        product.setScreen(request.getScreen());
        product.setChipset(request.getChipset());
        product.setRearCamera(request.getRearCamera());
        product.setFrontCamera(request.getFrontCamera());
        product.setBattery(request.getBattery());
        product.setOs(request.getOs());
        product.setConnectivity(request.getConnectivity());
        if (request.getRating() != null) {
            product.setRating(request.getRating());
        }
        if (request.getReviewCount() != null) {
            product.setReviewCount(request.getReviewCount());
        }
        product.setFeatured(request.isFeatured());
        product.setFlashSale(request.isFlashSale());
        product.setActive(request.isActive());

        if (request.getVariants() != null) {
            product.getVariants().clear();
            for (ProductVariantDto vDto : request.getVariants()) {
                if (vDto.getColor() == null || vDto.getStorage() == null) continue;
                ProductVariant variant = new ProductVariant();
                variant.setColor(vDto.getColor().trim());
                variant.setColorHex(vDto.getColorHex() != null ? vDto.getColorHex().trim() : "#1E293B");
                variant.setStorage(vDto.getStorage().trim());
                variant.setPrice(vDto.getPrice() != null ? vDto.getPrice() : request.getPrice());
                variant.setOriginalPrice(vDto.getOriginalPrice() != null ? vDto.getOriginalPrice() : request.getOriginalPrice());
                variant.setStock(vDto.getStock() != null ? vDto.getStock() : request.getStock());
                product.addVariant(variant);
            }
        }
    }

    private Sort resolveSort(String sortBy) {
        if (sortBy == null) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        return switch (sortBy) {
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "price");
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "price");
            case "rating_desc" -> Sort.by(Sort.Direction.DESC, "rating", "reviewCount");
            case "popular" -> Sort.by(Sort.Direction.DESC, "soldCount");
            case "discount_desc" -> Sort.by(Sort.Direction.DESC, "discountPercent");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
    }

    private String generateUniqueSlug(String name, Long currentId) {
        String normalized = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");

        String baseSlug = normalized.isEmpty() ? "phone" : normalized;
        String candidate = baseSlug;
        var existing = productRepository.findBySlug(candidate);
        if (existing.isPresent() && (currentId == null || !existing.get().getId().equals(currentId))) {
            candidate = baseSlug + "-" + UUID.randomUUID().toString().substring(0, 6);
        }
        return candidate;
    }

    public ProductDto toDto(Product p) {
        ProductDto dto = new ProductDto();
        dto.setId(p.getId());
        dto.setName(p.getName());
        dto.setSlug(p.getSlug());
        dto.setBrand(p.getBrand());
        dto.setCategory(p.getCategory() != null ? p.getCategory() : "PHONE");
        dto.setPrice(p.getPrice());
        dto.setOriginalPrice(p.getOriginalPrice());
        dto.setDiscountPercent(p.getDiscountPercent());
        dto.setStock(p.getStock());
        dto.setRating(p.getRating());
        dto.setReviewCount(p.getReviewCount());
        dto.setSoldCount(p.getSoldCount());
        dto.setThumbnail(p.getThumbnail());
        dto.setImages(p.getImages().stream().map(ProductImage::getUrl).toList());
        dto.setGallery(p.getImages().stream().map(productImageService::toDto).toList());
        dto.setDescription(p.getDescription());
        dto.setRam(p.getRam());
        dto.setStorage(p.getStorage());
        dto.setScreen(p.getScreen());
        dto.setChipset(p.getChipset());
        dto.setRearCamera(p.getRearCamera());
        dto.setFrontCamera(p.getFrontCamera());
        dto.setBattery(p.getBattery());
        dto.setOs(p.getOs());
        dto.setConnectivity(p.getConnectivity());
        dto.setFeatured(p.isFeatured());
        dto.setFlashSale(p.isFlashSale());
        dto.setActive(p.isActive());
        dto.setCreatedAt(p.getCreatedAt());

        List<ProductVariantDto> variantDtos = p.getVariants().stream().map(v -> {
            ProductVariantDto vDto = new ProductVariantDto();
            vDto.setId(v.getId());
            vDto.setColor(v.getColor());
            vDto.setColorHex(v.getColorHex());
            vDto.setStorage(v.getStorage());
            vDto.setPrice(v.getPrice());
            vDto.setOriginalPrice(v.getOriginalPrice());
            vDto.setStock(v.getStock());
            return vDto;
        }).toList();
        dto.setVariants(variantDtos);

        return dto;
    }
}
