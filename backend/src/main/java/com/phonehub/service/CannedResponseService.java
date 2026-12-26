package com.phonehub.service;

import com.phonehub.dto.CannedResponseRequest;
import com.phonehub.entity.CannedResponse;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.CannedResponseRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CannedResponseService {

    private final CannedResponseRepository cannedResponseRepository;
    private final ActivityLogService activityLogService;

    public CannedResponseService(
            CannedResponseRepository cannedResponseRepository,
            ActivityLogService activityLogService
    ) {
        this.cannedResponseRepository = cannedResponseRepository;
        this.activityLogService = activityLogService;
    }

    @Transactional(readOnly = true)
    public List<CannedResponse> getAll(boolean activeOnly) {
        return activeOnly
                ? cannedResponseRepository.findByActiveTrueOrderBySortOrderAscIdAsc()
                : cannedResponseRepository.findAllByOrderBySortOrderAscIdAsc();
    }

    @Transactional
    public CannedResponse create(CannedResponseRequest req) {
        String normalizedShortcut = normalizeShortcut(req.getShortcut());
        if (cannedResponseRepository.findByShortcutIgnoreCase(normalizedShortcut).isPresent()) {
            throw new BadRequestException("Phím tắt '" + normalizedShortcut + "' đã tồn tại");
        }
        CannedResponse entity = new CannedResponse();
        apply(entity, req, normalizedShortcut);
        CannedResponse saved = cannedResponseRepository.save(entity);
        activityLogService.logCurrent(
                "MANAGE_CANNED_RESPONSE",
                "CANNED_RESPONSE",
                String.valueOf(saved.getId()),
                "Tạo tin nhắn mẫu \"" + saved.getTitle() + "\" (" + saved.getShortcut() + ")",
                saved.getContent()
        );
        return saved;
    }

    @Transactional
    public CannedResponse update(Long id, CannedResponseRequest req) {
        CannedResponse entity = cannedResponseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin nhắn mẫu"));
        String normalizedShortcut = normalizeShortcut(req.getShortcut());
        cannedResponseRepository.findByShortcutIgnoreCase(normalizedShortcut)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new BadRequestException("Phím tắt '" + normalizedShortcut + "' đã được dùng");
                });
        apply(entity, req, normalizedShortcut);
        CannedResponse saved = cannedResponseRepository.save(entity);
        activityLogService.logCurrent(
                "MANAGE_CANNED_RESPONSE",
                "CANNED_RESPONSE",
                String.valueOf(saved.getId()),
                "Cập nhật tin nhắn mẫu \"" + saved.getTitle() + "\" (" + saved.getShortcut() + ")",
                saved.getContent()
        );
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        CannedResponse entity = cannedResponseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin nhắn mẫu"));
        cannedResponseRepository.delete(entity);
        activityLogService.logCurrent(
                "MANAGE_CANNED_RESPONSE",
                "CANNED_RESPONSE",
                String.valueOf(id),
                "Xóa tin nhắn mẫu \"" + entity.getTitle() + "\" (" + entity.getShortcut() + ")",
                null
        );
    }

    private void apply(CannedResponse entity, CannedResponseRequest req, String shortcut) {
        entity.setTitle(req.getTitle().trim());
        entity.setShortcut(shortcut);
        entity.setCategory(req.getCategory() != null && !req.getCategory().isBlank() ? req.getCategory().trim() : "Chung");
        entity.setContent(req.getContent().trim());
        entity.setSortOrder(req.getSortOrder() != null ? req.getSortOrder() : 0);
        entity.setActive(req.isActive());
    }

    private String normalizeShortcut(String raw) {
        String s = raw == null ? "" : raw.trim().toLowerCase().replaceAll("\\s+", "");
        if (!s.startsWith("/")) {
            s = "/" + s;
        }
        return s;
    }
}
