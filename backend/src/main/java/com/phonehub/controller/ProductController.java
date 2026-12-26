package com.phonehub.controller;

import com.phonehub.dto.BrandOverviewDto;
import com.phonehub.dto.PageResponse;
import com.phonehub.dto.ProductDto;
import com.phonehub.service.ProductService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<ProductDto>> getProducts(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String ram,
            @RequestParam(required = false) String storage,
            @RequestParam(required = false) Boolean flashSale,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(defaultValue = "newest") String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(productService.getProducts(
                keyword, brand, category, minPrice, maxPrice, ram, storage,
                flashSale, featured, sortBy, page, size, true
        ));
    }

    @GetMapping("/suggestions")
    public ResponseEntity<List<ProductDto>> getSuggestions(@RequestParam(defaultValue = "") String keyword) {
        return ResponseEntity.ok(productService.getSearchSuggestions(keyword));
    }

    @GetMapping("/flash-sale")
    public ResponseEntity<List<ProductDto>> getFlashSaleProducts(
            @RequestParam(required = false) String category
    ) {
        return ResponseEntity.ok(productService.getFlashSaleProducts(category));
    }

    @GetMapping("/featured")
    public ResponseEntity<List<ProductDto>> getFeaturedProducts(
            @RequestParam(required = false) String category
    ) {
        return ResponseEntity.ok(productService.getFeaturedProducts(category));
    }

    @GetMapping("/brands")
    public ResponseEntity<List<String>> getBrands() {
        return ResponseEntity.ok(productService.getBrands());
    }

    @GetMapping("/brands/overview")
    public ResponseEntity<List<BrandOverviewDto>> getBrandsOverview() {
        return ResponseEntity.ok(productService.getBrandsOverview());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProductDto> getProductById(@PathVariable Long id) {
        return ResponseEntity.ok(productService.getProductById(id));
    }

    @GetMapping("/{id}/related")
    public ResponseEntity<List<ProductDto>> getRelatedProducts(@PathVariable Long id) {
        return ResponseEntity.ok(productService.getRelatedProducts(id));
    }
}
