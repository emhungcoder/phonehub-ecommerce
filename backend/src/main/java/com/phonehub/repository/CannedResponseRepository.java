package com.phonehub.repository;

import com.phonehub.entity.CannedResponse;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CannedResponseRepository extends JpaRepository<CannedResponse, Long> {
    List<CannedResponse> findByActiveTrueOrderBySortOrderAscIdAsc();
    List<CannedResponse> findAllByOrderBySortOrderAscIdAsc();
    Optional<CannedResponse> findByShortcutIgnoreCase(String shortcut);
}
