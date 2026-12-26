package com.phonehub.repository;

import com.phonehub.entity.Product;
import com.phonehub.entity.ProductVariant;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

public class ProductSpecifications {

    private ProductSpecifications() {}

    public static Specification<Product> withFilters(
            String keyword,
            String brand,
            String category,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            String ram,
            String storage,
            Boolean flashSale,
            Boolean featured,
            boolean activeOnly
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (activeOnly) {
                predicates.add(cb.isTrue(root.get("active")));
            }

            if (keyword != null && !keyword.trim().isEmpty()) {
                String pattern = "%" + keyword.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("brand")), pattern),
                        cb.like(cb.lower(root.get("chipset")), pattern)
                ));
            }

            if (brand != null && !brand.trim().isEmpty()) {
                String[] brands = brand.split(",");
                List<Predicate> brandPredicates = new ArrayList<>();
                for (String b : brands) {
                    if (!b.trim().isEmpty()) {
                        brandPredicates.add(cb.equal(cb.lower(root.get("brand")), b.trim().toLowerCase()));
                    }
                }
                if (!brandPredicates.isEmpty()) {
                    predicates.add(cb.or(brandPredicates.toArray(new Predicate[0])));
                }
            }

            if (category != null && !category.trim().isEmpty()) {
                String cat = category.trim().toUpperCase();
                if ("ACCESSORY".equals(cat) || "ACCESSORIES".equals(cat)) {
                    predicates.add(cb.notEqual(cb.upper(root.get("category")), "PHONE"));
                } else {
                    predicates.add(cb.equal(cb.upper(root.get("category")), cat));
                }
            }

            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            }

            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            }

            if (ram != null && !ram.trim().isEmpty()) {
                predicates.add(cb.equal(cb.lower(root.get("ram")), ram.trim().toLowerCase()));
            }

            if (storage != null && !storage.trim().isEmpty()) {
                if (query != null) {
                    query.distinct(true);
                }
                Join<Product, ProductVariant> variantJoin = root.join("variants", JoinType.LEFT);
                predicates.add(cb.or(
                        cb.equal(cb.lower(root.get("storage")), storage.trim().toLowerCase()),
                        cb.equal(cb.lower(variantJoin.get("storage")), storage.trim().toLowerCase())
                ));
            }

            if (Boolean.TRUE.equals(flashSale)) {
                predicates.add(cb.isTrue(root.get("flashSale")));
            }

            if (Boolean.TRUE.equals(featured)) {
                predicates.add(cb.isTrue(root.get("featured")));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
