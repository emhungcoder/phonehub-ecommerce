package com.phonehub.repository;

import com.phonehub.entity.PriceAlert;
import org.springframework.data.jpa.repository.JpaRepository;

import java.math.BigDecimal;
import java.util.List;

public interface PriceAlertRepository extends JpaRepository<PriceAlert, Long> {
    List<PriceAlert> findByProductIdAndNotifiedFalseAndTargetPriceGreaterThanEqual(Long productId, BigDecimal currentPrice);
    List<PriceAlert> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<PriceAlert> findByEmailIgnoreCaseOrderByCreatedAtDesc(String email);
}
