package com.phonehub.repository;

import com.phonehub.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

    Optional<Product> findBySlug(String slug);

    boolean existsBySlug(String slug);

    List<Product> findTop8ByActiveTrueAndFlashSaleTrueOrderByDiscountPercentDesc();

    List<Product> findTop8ByActiveTrueAndFlashSaleTrueAndCategoryOrderByDiscountPercentDesc(String category);

    List<Product> findTop8ByActiveTrueAndFlashSaleTrueAndCategoryNotOrderByDiscountPercentDesc(String category);

    List<Product> findTop8ByActiveTrueAndFeaturedTrueOrderBySoldCountDesc();

    List<Product> findTop8ByActiveTrueAndFeaturedTrueAndCategoryOrderBySoldCountDesc(String category);

    List<Product> findTop8ByActiveTrueAndFeaturedTrueAndCategoryNotOrderBySoldCountDesc(String category);

    List<Product> findTop6ByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndBrandContainingIgnoreCase(
            String name, String brand);

    List<Product> findTop5ByActiveTrueAndStockLessThanEqualOrderByStockAsc(int threshold);

    @Query("SELECT DISTINCT p.brand FROM Product p WHERE p.active = true ORDER BY p.brand ASC")
    List<String> findDistinctActiveBrands();

    long countByBrandIgnoreCase(String brand);

    List<Product> findByBrandIgnoreCase(String brand);
}
