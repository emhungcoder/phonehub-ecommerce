package com.phonehub.repository;

import com.phonehub.entity.Accessory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AccessoryRepository extends JpaRepository<Accessory, Long> {
    List<Accessory> findByActiveTrueAndCompatibleBrandIn(List<String> brands);
    List<Accessory> findByActiveTrue();
}
