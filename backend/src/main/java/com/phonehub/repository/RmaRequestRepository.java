package com.phonehub.repository;

import com.phonehub.entity.RmaRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface RmaRequestRepository extends JpaRepository<RmaRequest, Long> {

    List<RmaRequest> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<RmaRequest> findAllByOrderByCreatedAtDesc();

    boolean existsByOrderIdAndProductIdAndStatusIn(
            Long orderId,
            Long productId,
            Collection<RmaRequest.RmaStatus> statuses
    );

    long countByStatus(RmaRequest.RmaStatus status);
}
