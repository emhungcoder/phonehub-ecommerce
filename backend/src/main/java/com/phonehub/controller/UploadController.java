package com.phonehub.controller;

import com.phonehub.dto.UploadResponse;
import com.phonehub.exception.BadRequestException;
import com.phonehub.service.ProductImageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * API upload ảnh dùng chung.
 *  - folder=products : chỉ ADMIN (ảnh sản phẩm / ảnh theo màu)
 *  - folder=reviews  : mọi tài khoản đã đăng nhập (ảnh đánh giá thực tế - Giai đoạn 3)
 */
@RestController
@RequestMapping("/api/upload")
public class UploadController {

    private static final Map<String, Boolean> FOLDER_REQUIRES_ADMIN = Map.of(
            "products", true,
            "brands", true,
            "reviews", false,
            "rma", false
    );

    private final ProductImageService productImageService;

    public UploadController(ProductImageService productImageService) {
        this.productImageService = productImageService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<List<UploadResponse>> upload(
            @RequestParam("files") List<MultipartFile> files,
            @RequestParam(defaultValue = "products") String folder,
            Authentication authentication
    ) {
        Boolean requiresAdmin = FOLDER_REQUIRES_ADMIN.get(folder);
        if (requiresAdmin == null) {
            throw new BadRequestException("Thư mục upload không được hỗ trợ: " + folder);
        }
        if (requiresAdmin && !isAdmin(authentication)) {
            throw new AccessDeniedException("Chỉ quản trị viên được tải ảnh sản phẩm");
        }

        List<UploadResponse> body = productImageService.storeUploads(files, folder).stream()
                .map(f -> new UploadResponse(f.url(), f.filename(), f.size(), f.contentType()))
                .toList();
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    private boolean isAdmin(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()) || "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
