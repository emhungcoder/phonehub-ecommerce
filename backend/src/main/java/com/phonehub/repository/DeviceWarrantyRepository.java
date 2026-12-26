package com.phonehub.repository;

import com.phonehub.entity.DeviceWarranty;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeviceWarrantyRepository extends JpaRepository<DeviceWarranty, Long> {
    Optional<DeviceWarranty> findByImei(String imei);
    boolean existsByImei(String imei);
    boolean existsByOrderId(Long orderId);
    List<DeviceWarranty> findByOrderIdOrderByIdAsc(Long orderId);
    List<DeviceWarranty> findByUserIdOrderByActivatedAtDesc(Long userId);
    List<DeviceWarranty> findAllByOrderByActivatedAtDesc();
}
