package com.phonehub.repository;

import com.phonehub.entity.PriceHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface PriceHistoryRepository extends JpaRepository<PriceHistory, Long> {
    List<PriceHistory> findByProductIdAndRecordedAtAfterOrderByRecordedAtAsc(Long productId, LocalDateTime since);
    List<PriceHistory> findByProductIdOrderByRecordedAtAsc(Long productId);
    boolean existsByProductId(Long productId);
}
