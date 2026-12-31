package com.phonehub.controller;

import com.phonehub.dto.ProductDto;
import com.phonehub.service.WishlistService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    @GetMapping
    public ResponseEntity<List<ProductDto>> getMyWishlist(Authentication authentication) {
        return ResponseEntity.ok(wishlistService.getMyWishlist(authentication.getName()));
    }

    @GetMapping("/ids")
    public ResponseEntity<List<Long>> getMyWishlistIds(Authentication authentication) {
        return ResponseEntity.ok(wishlistService.getMyWishlistIds(authentication.getName()));
    }

    @PostMapping("/{productId}/toggle")
    public ResponseEntity<Map<String, Object>> toggleWishlist(
            Authentication authentication,
            @PathVariable Long productId
    ) {
        return ResponseEntity.ok(wishlistService.toggleWishlist(authentication.getName(), productId));
    }
}
