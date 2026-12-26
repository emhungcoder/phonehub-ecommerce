package com.phonehub.repository;

import com.phonehub.entity.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ProductImageRepository extends JpaRepository<ProductImage, Long> {

    boolean existsByUrl(String url);

    Optional<ProductImage> findByIdAndProductId(Long id, Long productId);
}
