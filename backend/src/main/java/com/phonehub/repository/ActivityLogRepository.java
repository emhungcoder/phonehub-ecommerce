package com.phonehub.repository;

import com.phonehub.entity.AdminActivityLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ActivityLogRepository extends JpaRepository<AdminActivityLog, Long> {

    @Query("""
            SELECT a FROM AdminActivityLog a
            WHERE (:action IS NULL OR a.action = :action)
              AND (:actorRole IS NULL OR a.actorRole = :actorRole)
              AND (:targetType IS NULL OR a.targetType = :targetType)
              AND (:keyword IS NULL OR LOWER(a.summary) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(a.actorName) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(a.actorEmail) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(COALESCE(a.details, '')) LIKE LOWER(CONCAT('%', :keyword, '%')))
            ORDER BY a.createdAt DESC
            """)
    Page<AdminActivityLog> searchLogs(
            @Param("action") String action,
            @Param("actorRole") String actorRole,
            @Param("targetType") String targetType,
            @Param("keyword") String keyword,
            Pageable pageable
    );
}
