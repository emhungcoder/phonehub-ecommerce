package com.phonehub.repository;

import com.phonehub.entity.TradeInRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TradeInRequestRepository extends JpaRepository<TradeInRequest, Long> {

    List<TradeInRequest> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<TradeInRequest> findAllByOrderByCreatedAtDesc();

    long countByStatus(TradeInRequest.TradeInStatus status);
}
