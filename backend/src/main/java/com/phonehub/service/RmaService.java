package com.phonehub.service;

import com.phonehub.dto.CreateRmaRequest;
import com.phonehub.dto.RmaDto;
import com.phonehub.dto.UpdateRmaStatusRequest;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.RmaRequestRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

@Service
public class RmaService {

    private static final List<RmaRequest.RmaStatus> ACTIVE_STATUSES = List.of(
            RmaRequest.RmaStatus.REQUESTED,
            RmaRequest.RmaStatus.APPROVED,
            RmaRequest.RmaStatus.PROCESSING
    );

    private final RmaRequestRepository rmaRepository;
    private final OrderRepository orderRepository;
    private final UserService userService;
    private final ActivityLogService activityLogService;
    private final ChatService chatService;
    private final Random random = new Random();

    public RmaService(
            RmaRequestRepository rmaRepository,
            OrderRepository orderRepository,
            UserService userService,
            ActivityLogService activityLogService,
            ChatService chatService
    ) {
        this.rmaRepository = rmaRepository;
        this.orderRepository = orderRepository;
        this.userService = userService;
        this.activityLogService = activityLogService;
        this.chatService = chatService;
    }

    @Transactional
    public RmaDto createRequest(String userEmail, CreateRmaRequest req) {
        User user = userService.getEntityByEmail(userEmail);
        Order order = orderRepository.findById(req.getOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng #" + req.getOrderId()));

        if (!order.getUser().getId().equals(user.getId())) {
            throw new BadRequestException("Bạn không có quyền gửi yêu cầu cho đơn hàng này");
        }
        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw new BadRequestException("Chỉ có thể gửi yêu cầu đổi trả / bảo hành cho đơn hàng đã hoàn thành");
        }

        OrderItem matchedItem = order.getItems().stream()
                .filter(i -> i.getProductId().equals(req.getProductId()) && !"ACCESSORY".equalsIgnoreCase(i.getItemType()))
                .findFirst()
                .orElseThrow(() -> new BadRequestException("Sản phẩm này không thuộc đơn hàng #" + order.getOrderCode()));

        if (req.getRequestType() == RmaRequest.RequestType.RETURN_7D) {
            LocalDateTime completedRef = order.getCompletedAt() != null ? order.getCompletedAt() : order.getCreatedAt();
            if (completedRef != null && Duration.between(completedRef, LocalDateTime.now()).toDays() > 7) {
                throw new BadRequestException("Đơn hàng đã quá hạn 7 ngày đổi trả. Vui lòng chọn yêu cầu Bảo hành kỹ thuật.");
            }
        }

        if (rmaRepository.existsByOrderIdAndProductIdAndStatusIn(order.getId(), req.getProductId(), ACTIVE_STATUSES)) {
            throw new BadRequestException("Sản phẩm này đang có một yêu cầu đổi trả / bảo hành chờ xử lý.");
        }

        RmaRequest entity = new RmaRequest();
        entity.setRmaCode("RMA-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + "-" + (1000 + random.nextInt(9000)));
        entity.setUser(user);
        entity.setOrderId(order.getId());
        entity.setOrderCode(order.getOrderCode());
        entity.setProductId(matchedItem.getProductId());
        entity.setProductName(matchedItem.getProductName());
        entity.setImei(req.getImei() != null && !req.getImei().isBlank() ? req.getImei().trim() : null);
        entity.setRequestType(req.getRequestType());
        entity.setReason(req.getReason().trim());
        List<String> images = req.getEvidenceImages() != null
                ? req.getEvidenceImages().stream().filter(s -> s != null && !s.isBlank()).limit(3).toList()
                : List.of();
        entity.setEvidenceImages(new ArrayList<>(images));
        entity.setStatus(RmaRequest.RmaStatus.REQUESTED);

        return toDto(rmaRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<RmaDto> getMyRequests(String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        return rmaRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RmaDto> getAllRequests() {
        return rmaRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public RmaDto updateStatus(Long id, UpdateRmaStatusRequest req, String actorEmail) {
        RmaRequest entity = rmaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiếu RMA #" + id));
        User actor = userService.getEntityByEmail(actorEmail);

        validateTransition(entity.getStatus(), req.getStatus());

        entity.setStatus(req.getStatus());
        if (req.getAdminNote() != null) {
            entity.setAdminNote(req.getAdminNote().trim());
        }
        entity.setHandledBy(actor.getFullName());
        RmaRequest saved = rmaRepository.save(entity);

        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "MANAGE_RMA",
                    "RMA",
                    saved.getRmaCode(),
                    "Cập nhật phiếu RMA " + saved.getRmaCode() + " sang " + saved.getStatus(),
                    "Đơn: " + saved.getOrderCode() + " | SP: " + saved.getProductName()
            );
        }
        if (chatService != null && saved.getUser() != null) {
            try {
                String msg = "Yêu cầu " + (saved.getRequestType() == RmaRequest.RequestType.RETURN_7D ? "đổi trả 7 ngày" : "bảo hành kỹ thuật")
                        + " #" + saved.getRmaCode() + " (" + saved.getProductName()
                        + ") đã chuyển sang trạng thái: " + translateStatus(saved.getStatus()) + ".";
                if (saved.getAdminNote() != null && !saved.getAdminNote().isBlank()) {
                    msg += "\n• Phản hồi từ PhoneHub: " + saved.getAdminNote();
                }
                chatService.sendSystemNotification(saved.getUser().getId(), "Đổi trả & Bảo hành · PhoneHub", msg);
            } catch (Exception ignored) {
                // never fail RMA update if chat fails
            }
        }
        return toDto(saved);
    }

    private void validateTransition(RmaRequest.RmaStatus current, RmaRequest.RmaStatus next) {
        if (current == RmaRequest.RmaStatus.RESOLVED || current == RmaRequest.RmaStatus.REJECTED) {
            throw new BadRequestException("Phiếu RMA đã kết thúc, không thể thay đổi trạng thái");
        }
        if (current == next) {
            return;
        }
        if (current == RmaRequest.RmaStatus.REQUESTED && next == RmaRequest.RmaStatus.PROCESSING) {
            throw new BadRequestException("Vui lòng duyệt (APPROVED) phiếu trước khi chuyển sang Đang xử lý");
        }
        if (current == RmaRequest.RmaStatus.REQUESTED && next == RmaRequest.RmaStatus.RESOLVED) {
            throw new BadRequestException("Vui lòng duyệt hoặc xử lý phiếu trước khi đóng hoàn tất");
        }
        if (next == RmaRequest.RmaStatus.REQUESTED) {
            throw new BadRequestException("Không thể chuyển ngược về trạng thái Mới yêu cầu");
        }
    }

    private String translateStatus(RmaRequest.RmaStatus st) {
        return switch (st) {
            case REQUESTED -> "Đã tiếp nhận";
            case APPROVED -> "Đã duyệt";
            case PROCESSING -> "Đang kiểm tra / sửa chữa";
            case RESOLVED -> "Hoàn tất xử lý";
            case REJECTED -> "Từ chối";
        };
    }

    public RmaDto toDto(RmaRequest r) {
        return new RmaDto(
                r.getId(),
                r.getRmaCode(),
                r.getUser() != null ? r.getUser().getFullName() : "",
                r.getUser() != null ? r.getUser().getEmail() : "",
                r.getOrderId(),
                r.getOrderCode(),
                r.getProductId(),
                r.getProductName(),
                r.getImei(),
                r.getRequestType().name(),
                r.getReason(),
                r.getEvidenceImages() != null ? new ArrayList<>(r.getEvidenceImages()) : List.of(),
                r.getStatus().name(),
                r.getAdminNote(),
                r.getHandledBy(),
                r.getCreatedAt(),
                r.getUpdatedAt()
        );
    }
}
