package com.phonehub.service;

import com.phonehub.dto.ProductDto;
import com.phonehub.entity.Product;
import com.phonehub.entity.User;
import com.phonehub.entity.WishlistItem;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.WishlistRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class WishlistService {

    private final WishlistRepository wishlistRepository;
    private final ProductRepository productRepository;
    private final UserService userService;
    private final ProductService productService;

    public WishlistService(
            WishlistRepository wishlistRepository,
            ProductRepository productRepository,
            UserService userService,
            ProductService productService
    ) {
        this.wishlistRepository = wishlistRepository;
        this.productRepository = productRepository;
        this.userService = userService;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getMyWishlist(String email) {
        User user = userService.getEntityByEmail(email);
        return wishlistRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(WishlistItem::getProduct)
                .filter(p -> p != null && p.isActive())
                .map(productService::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Long> getMyWishlistIds(String email) {
        User user = userService.getEntityByEmail(email);
        return wishlistRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(w -> w.getProduct().getId())
                .toList();
    }

    @Transactional
    public Map<String, Object> toggleWishlist(String email, Long productId) {
        User user = userService.getEntityByEmail(email);
        Optional<WishlistItem> existing = wishlistRepository.findByUserIdAndProductId(user.getId(), productId);

        boolean wishlisted;
        if (existing.isPresent()) {
            wishlistRepository.delete(existing.get());
            wishlisted = false;
        } else {
            Product product = productRepository.findById(productId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm #" + productId));
            wishlistRepository.save(new WishlistItem(user, product));
            wishlisted = true;
        }
        long count = wishlistRepository.countByUserId(user.getId());
        return Map.of(
                "productId", productId,
                "wishlisted", wishlisted,
                "count", count
        );
    }
}
