package com.phonehub.service;

import com.phonehub.dto.BrandOverviewDto;
import com.phonehub.dto.PageResponse;
import com.phonehub.dto.ProductDto;
import com.phonehub.dto.ProductRequest;
import com.phonehub.dto.ProductVariantDto;
import com.phonehub.entity.Product;
import com.phonehub.entity.ProductImage;
import com.phonehub.entity.ProductVariant;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.ProductSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductImageService productImageService;
    private final PriceAlertService priceAlertService;

    public ProductService(
            ProductRepository productRepository,
            ProductImageService productImageService,
            PriceAlertService priceAlertService
    ) {
        this.productRepository = productRepository;
        this.productImageService = productImageService;
        this.priceAlertService = priceAlertService;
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
        return productRepository.findTop8ByActiveTrueAndFlashSaleTrueOrderByDiscountPercentDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getFeaturedProducts() {
        return productRepository.findTop8ByActiveTrueAndFeaturedTrueOrderBySoldCountDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> getBrands() {
        return productRepository.findDistinctActiveBrands();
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

        return byBrand.entrySet().stream()
                .map(entry -> {
                    String brandName = entry.getKey();
                    List<Product> list = entry.getValue();
                    BigDecimal minPrice = list.stream()
                            .map(Product::getPrice)
                            .filter(java.util.Objects::nonNull)
                            .min(BigDecimal::compareTo)
                            .orElse(BigDecimal.ZERO);
                    List<String> categories = list.stream()
                            .map(p -> p.getCategory() != null ? p.getCategory().toUpperCase(Locale.ROOT) : "PHONE")
                            .distinct()
                            .toList();
                    boolean hasPhones = categories.contains("PHONE");
                    boolean hasAccessories = categories.stream().anyMatch(c -> !"PHONE".equals(c));
                    String sampleThumb = list.stream()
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
        List<Product> fallback = productRepository.findTop8ByActiveTrueAndFeaturedTrueOrderBySoldCountDesc();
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
        return toDto(saved);
    }

    @Transactional
    public void deleteProduct(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + id));
        productImageService.scheduleCleanupForProduct(product);
        productRepository.delete(product);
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
