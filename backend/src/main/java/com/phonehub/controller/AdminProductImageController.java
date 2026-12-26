package com.phonehub.controller;

import com.phonehub.dto.ProductDto;
import com.phonehub.service.ProductImageService;
import com.phonehub.service.ProductService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Quản lý ảnh trực tiếp trên một sản phẩm đã tồn tại.
 */
@RestController
@RequestMapping("/api/admin/products/{productId}/images")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
public class AdminProductImageController {

    private final ProductImageService productImageService;
    private final ProductService productService;

    public AdminProductImageController(ProductImageService productImageService, ProductService productService) {
        this.productImageService = productImageService;
        this.productService = productService;
    }

    /** Tải nhiều ảnh lên và gắn vào sản phẩm (tùy chọn gắn theo màu). */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ProductDto> upload(
            @PathVariable Long productId,
            @RequestParam("files") List<MultipartFile> files,
            @RequestParam(required = false) String color
    ) {
        productImageService.uploadToProduct(productId, files, color);
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.getProductById(productId));
    }

    @PatchMapping("/{imageId}/thumbnail")
    public ResponseEntity<ProductDto> setThumbnail(@PathVariable Long productId, @PathVariable Long imageId) {
        productImageService.setThumbnail(productId, imageId);
        return ResponseEntity.ok(productService.getProductById(productId));
    }

    @DeleteMapping("/{imageId}")
    public ResponseEntity<ProductDto> delete(@PathVariable Long productId, @PathVariable Long imageId) {
        productImageService.deleteImage(productId, imageId);
        return ResponseEntity.ok(productService.getProductById(productId));
    }
}
