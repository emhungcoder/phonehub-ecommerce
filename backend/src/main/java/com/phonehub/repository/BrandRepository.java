package com.phonehub.repository;

import com.phonehub.entity.Brand;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BrandRepository extends JpaRepository<Brand, Long> {
    Optional<Brand> findByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCase(String name);
    boolean existsBySlug(String slug);
    List<Brand> findByActiveTrueOrderBySortOrderAscNameAsc();
    List<Brand> findAllByOrderBySortOrderAscNameAsc();
}
