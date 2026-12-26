package com.phonehub.repository;

import com.phonehub.entity.BranchStock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface BranchStockRepository extends JpaRepository<BranchStock, Long> {
    List<BranchStock> findByProductIdOrderByQuantityDesc(Long productId);
    Optional<BranchStock> findByBranchIdAndProductId(Long branchId, Long productId);

    @Query("SELECT bs FROM BranchStock bs JOIN FETCH bs.branch JOIN FETCH bs.product ORDER BY bs.quantity ASC, bs.product.name ASC")
    List<BranchStock> findAllWithBranchAndProduct();
}
