package com.phonehub.service;

import com.phonehub.dto.ActivityLogDto;
import com.phonehub.dto.PageResponse;
import com.phonehub.entity.AdminActivityLog;
import com.phonehub.entity.User;
import com.phonehub.repository.ActivityLogRepository;
import com.phonehub.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ActivityLogService {

    private final ActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;

    public ActivityLogService(ActivityLogRepository activityLogRepository, UserRepository userRepository) {
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
    }

    /**
     * Ghi nhật ký hoạt động lấy tự động thông tin người thực hiện từ SecurityContext hiện tại.
     */
    @Transactional
    public void logCurrent(String action, String targetType, String targetId, String summary, String details) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName()))
                ? auth.getName()
                : "system@phonehub.vn";
        log(email, action, targetType, targetId, summary, details);
    }

    @Transactional
    public void log(String actorEmail, String action, String targetType, String targetId, String summary, String details) {
        User actor = actorEmail != null ? userRepository.findByEmail(actorEmail).orElse(null) : null;

        AdminActivityLog entry = new AdminActivityLog();
        entry.setActorEmail(actor != null ? actor.getEmail() : (actorEmail != null ? actorEmail : "system@phonehub.vn"));
        entry.setActorName(actor != null ? actor.getFullName() : "Hệ thống");
        entry.setActorRole(actor != null ? actor.getRole().name() : "SYSTEM");
        entry.setAction(action);
        entry.setTargetType(targetType);
        entry.setTargetId(targetId);
        entry.setSummary(summary != null && summary.length() > 300 ? summary.substring(0, 297) + "..." : summary);
        entry.setDetails(details);
        activityLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public PageResponse<ActivityLogDto> getLogs(
            String action,
            String actorRole,
            String targetType,
            String keyword,
            int page,
            int size
    ) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        Page<AdminActivityLog> result = activityLogRepository.searchLogs(
                blankToNull(action),
                blankToNull(actorRole),
                blankToNull(targetType),
                blankToNull(keyword),
                pageable
        );
        List<ActivityLogDto> content = result.getContent().stream().map(this::toDto).toList();
        return new PageResponse<>(
                content,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast()
        );
    }

    private String blankToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    public ActivityLogDto toDto(AdminActivityLog a) {
        return new ActivityLogDto(
                a.getId(),
                a.getActorEmail(),
                a.getActorName(),
                a.getActorRole(),
                a.getAction(),
                a.getTargetType(),
                a.getTargetId(),
                a.getSummary(),
                a.getDetails(),
                a.getCreatedAt()
        );
    }
}
