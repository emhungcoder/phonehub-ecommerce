package com.phonehub.repository;

import com.phonehub.entity.BranchStock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BranchStockRepository extends JpaRepository<BranchStock, Long> {
    List<BranchStock> findByProductIdOrderByQuantityDesc(Long productId);
    Optional<BranchStock> findByBranchIdAndProductId(Long branchId, Long productId);
}
