package com.phonehub.controller;

import com.phonehub.dto.BrandDto;
import com.phonehub.dto.BrandRequest;
import com.phonehub.service.BrandService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
public class BrandController {

    private final BrandService brandService;

    public BrandController(BrandService brandService) {
        this.brandService = brandService;
    }

    /** Public endpoint: lấy danh sách hãng đang hoạt động (tùy chọn ?type=PHONE|ACCESSORY). */
    @GetMapping("/api/brands")
    public ResponseEntity<List<BrandDto>> getPublicBrands(
            @RequestParam(required = false) String type
    ) {
        return ResponseEntity.ok(brandService.getPublicBrands(type));
    }

    /** Super Admin: xem tất cả thương hiệu (kể cả đang ẩn) kèm thống kê số SP ĐT/Phụ kiện. */
    @GetMapping("/api/admin/brands")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<List<BrandDto>> getAdminBrands(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(brandService.getAllBrandsAdmin(type, keyword));
    }

    @PostMapping("/api/admin/brands")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<BrandDto> createBrand(@Valid @RequestBody BrandRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(brandService.createBrand(request));
    }

    @PutMapping("/api/admin/brands/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<BrandDto> updateBrand(
            @PathVariable Long id,
            @Valid @RequestBody BrandRequest request
    ) {
        return ResponseEntity.ok(brandService.updateBrand(id, request));
    }

    @PatchMapping("/api/admin/brands/{id}/toggle-active")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<BrandDto> toggleActive(@PathVariable Long id) {
        return ResponseEntity.ok(brandService.toggleActive(id));
    }

    @DeleteMapping("/api/admin/brands/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    public ResponseEntity<Map<String, String>> deleteBrand(@PathVariable Long id) {
        brandService.deleteBrand(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa thương hiệu thành công"));
    }
}
