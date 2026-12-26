package com.phonehub.repository;

import com.phonehub.entity.StockReservation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface StockReservationRepository extends JpaRepository<StockReservation, Long> {
    List<StockReservation> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<StockReservation> findAllByOrderByCreatedAtDesc();
    List<StockReservation> findByStatusAndExpiresAtBefore(StockReservation.ReservationStatus status, LocalDateTime now);
}
