package com.phonehub.service;

import com.phonehub.dto.ChatMessageDto;
import com.phonehub.dto.ChatRoomSummaryDto;
import com.phonehub.dto.ChatSendRequest;
import com.phonehub.dto.CustomerChatContextDto;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
public class ChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final UserService userService;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final StockReservationRepository reservationRepository;
    private final DeviceWarrantyRepository warrantyRepository;

    public ChatService(
            ChatMessageRepository chatMessageRepository,
            SimpMessagingTemplate messagingTemplate,
            UserService userService
    ) {
        this(chatMessageRepository, messagingTemplate, userService, null, null, null, null);
    }

    @Autowired
    public ChatService(
            ChatMessageRepository chatMessageRepository,
            SimpMessagingTemplate messagingTemplate,
            UserService userService,
            UserRepository userRepository,
            OrderRepository orderRepository,
            StockReservationRepository reservationRepository,
            DeviceWarrantyRepository warrantyRepository
    ) {
        this.chatMessageRepository = chatMessageRepository;
        this.messagingTemplate = messagingTemplate;
        this.userService = userService;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.reservationRepository = reservationRepository;
        this.warrantyRepository = warrantyRepository;
    }

    public void assertCanAccessRoom(String userEmail, String roomId) {
        User user = userService.getEntityByEmail(userEmail);
        if (user.getRole().isAdminPortal()) {
            return;
        }
        String ownRoom = "user-" + user.getId();
        if (!ownRoom.equals(roomId)) {
            throw new BadRequestException("Bạn không có quyền truy cập phòng chat này");
        }
    }

    /**
     * Gửi tin nhắn dựa trên danh tính đã xác thực ở server (chống giả mạo senderRole = ADMIN hoặc gửi nhầm phòng).
     */
    @Transactional
    public ChatMessageDto sendAuthenticatedMessage(String userEmail, ChatSendRequest req) {
        User sender = userService.getEntityByEmail(userEmail);
        if (req.getRoomId() == null || !req.getRoomId().startsWith("user-")) {
            throw new BadRequestException("Mã phòng chat không hợp lệ");
        }
        assertCanAccessRoom(userEmail, req.getRoomId());

        req.setSenderId(sender.getId());
        req.setSenderName(sender.getFullName());
        req.setSenderRole(sender.getRole().isAdminPortal() ? "ADMIN" : "CUSTOMER");
        return sendMessage(req);
    }

    @Transactional
    public ChatMessageDto sendMessage(ChatSendRequest req) {
        if (req.getRoomId() == null || req.getRoomId().isBlank()) {
            throw new BadRequestException("Thiếu mã phòng chat");
        }
        if ((req.getContent() == null || req.getContent().isBlank()) && req.getProductId() == null) {
            throw new BadRequestException("Nội dung tin nhắn không được để trống");
        }

        ChatMessage msg = new ChatMessage();
        msg.setRoomId(req.getRoomId().trim());
        msg.setSenderId(req.getSenderId());
        msg.setSenderName(req.getSenderName() != null && !req.getSenderName().isBlank()
                ? req.getSenderName().trim() : "Khách hàng");
        String role = "ADMIN".equalsIgnoreCase(req.getSenderRole()) ? "ADMIN" : "CUSTOMER";
        msg.setSenderRole(role);
        msg.setContent(req.getContent() != null && !req.getContent().isBlank()
                ? req.getContent().trim()
                : "Tôi cần tư vấn về sản phẩm này");
        msg.setProductId(req.getProductId());
        msg.setProductName(req.getProductName());
        msg.setProductThumbnail(req.getProductThumbnail());
        msg.setProductPrice(req.getProductPrice());
        msg.setReadByAdmin("ADMIN".equals(role));
        msg.setReadByCustomer("CUSTOMER".equals(role));

        ChatMessage saved = chatMessageRepository.save(msg);
        ChatMessageDto dto = toDto(saved);

        // Broadcast real-time to room subscribers & Admin inbox
        messagingTemplate.convertAndSend("/topic/chat/" + saved.getRoomId(), dto);
        messagingTemplate.convertAndSend("/topic/admin/chats", dto);

        return dto;
    }

    /**
     * Tự động gửi tin nhắn thông báo vào phòng chat của khách hàng mỗi khi Admin/Staff cập nhật trạng thái đơn hàng.
     * Lưu vào DB với readByCustomer=false và đẩy real-time qua WebSocket để khách lập tức thấy chấm đỏ + toast + chuông.
     */
    @Transactional
    public ChatMessageDto sendOrderStatusNotification(
            Order order,
            OrderStatus oldStatus,
            OrderStatus newStatus,
            List<DeviceWarranty> activatedWarranties
    ) {
        if (order == null || order.getUser() == null || order.getUser().getId() == null) {
            return null;
        }
        String roomId = "user-" + order.getUser().getId();
        String totalFormatted = formatVnd(order.getTotalAmount());

        StringBuilder body = new StringBuilder();
        switch (newStatus) {
            case SHIPPING -> body.append("Đơn hàng #").append(order.getOrderCode())
                    .append(" của bạn đã được xác nhận và bàn giao cho đơn vị vận chuyển!\n")
                    .append("• Tổng thanh toán: ").append(totalFormatted).append("\n")
                    .append("• Địa chỉ nhận: ").append(order.getShippingAddress()).append("\n")
                    .append("Vui lòng chú ý điện thoại để nhận hàng. Bạn có thể kiểm tra chi tiết tại mục Đơn hàng của tôi.");
            case COMPLETED -> {
                body.append("Đơn hàng #").append(order.getOrderCode())
                        .append(" đã giao thành công! Cảm ơn bạn đã tin tưởng mua sắm tại PhoneHub.\n")
                        .append("• Tổng thanh toán: ").append(totalFormatted);
                if (order.getPointsEarned() != null && order.getPointsEarned() > 0) {
                    body.append("\n• Điểm thưởng đã cộng: +").append(order.getPointsEarned()).append(" điểm");
                }
                if (activatedWarranties != null && !activatedWarranties.isEmpty()) {
                    body.append("\n• Bảo hành điện tử 12 tháng đã kích hoạt (")
                            .append(activatedWarranties.size())
                            .append(" máy):");
                    for (DeviceWarranty w : activatedWarranties) {
                        body.append("\n  - ").append(w.getProductName())
                                .append(" — IMEI: ").append(w.getImei());
                    }
                }
                body.append("\nBạn đã có thể tải Hóa đơn PDF và viết đánh giá sản phẩm trong mục Đơn hàng của tôi.");
            }
            case CANCELLED -> {
                body.append("Đơn hàng #").append(order.getOrderCode())
                        .append(" đã được cập nhật sang trạng thái Đã hủy.");
                if (order.getCancelReason() != null && !order.getCancelReason().isBlank()) {
                    body.append("\n• Lý do hủy: ").append(order.getCancelReason());
                }
                if (order.getRefundStatus() == RefundStatus.PENDING_REFUND) {
                    body.append("\n• Hoàn tiền: Yêu cầu hoàn ")
                            .append(formatVnd(order.getRefundAmount() != null ? order.getRefundAmount() : order.getTotalAmount()))
                            .append(" đã được chuyển sang trạng thái Chờ hoàn tiền. Bộ phận kế toán/CSKH sẽ xử lý sớm nhất.");
                }
                body.append("\n• Điểm thưởng và mã giảm giá đã sử dụng (nếu có) đã được hoàn trả tự động về tài khoản của bạn.")
                        .append("\nNếu cần hỗ trợ đặt lại hoặc có thắc mắc, bạn hãy nhắn trực tiếp tại khung chat này nhé!");
            }
            default -> body.append("Đơn hàng #").append(order.getOrderCode())
                    .append(" vừa được cập nhật trạng thái sang: ").append(newStatus.name()).append(".");
        }

        OrderItem primaryItem = null;
        if (order.getItems() != null && !order.getItems().isEmpty()) {
            primaryItem = order.getItems().stream()
                    .filter(i -> "PHONE".equalsIgnoreCase(i.getItemType()))
                    .findFirst()
                    .orElseGet(() -> order.getItems().stream()
                            .filter(i -> !"ACCESSORY".equalsIgnoreCase(i.getItemType()))
                            .findFirst()
                            .orElse(null));
        }

        ChatSendRequest req = new ChatSendRequest();
        req.setRoomId(roomId);
        req.setSenderRole("ADMIN");
        req.setSenderName("Cập nhật đơn hàng · PhoneHub");
        req.setContent(body.toString());
        if (primaryItem != null) {
            req.setProductId(primaryItem.getProductId());
            req.setProductName(primaryItem.getProductName());
            req.setProductThumbnail(primaryItem.getProductThumbnail());
            req.setProductPrice(primaryItem.getUnitPrice());
        }
        return sendMessage(req);
    }

    /**
     * Gửi tin nhắn tự động thông báo khách hàng khi Admin/Staff xác nhận đã hoàn tiền.
     */
    @Transactional
    public ChatMessageDto sendRefundCompletedNotification(Order order) {
        if (order == null || order.getUser() == null || order.getUser().getId() == null) {
            return null;
        }
        String roomId = "user-" + order.getUser().getId();
        BigDecimal amount = order.getRefundAmount() != null ? order.getRefundAmount() : order.getTotalAmount();

        StringBuilder body = new StringBuilder();
        body.append("Đơn hàng #").append(order.getOrderCode()).append(" đã được hoàn tiền thành công!\n")
                .append("• Số tiền đã hoàn: ").append(formatVnd(amount));
        if (order.getRefundTransactionCode() != null && !order.getRefundTransactionCode().isBlank()) {
            body.append("\n• Mã giao dịch hoàn tiền: ").append(order.getRefundTransactionCode());
        }
        if (order.getRefundedAt() != null) {
            body.append("\n• Thời gian xác nhận: ")
                    .append(order.getRefundedAt().format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")));
        }
        body.append("\nTiền sẽ hiển thị trong tài khoản/ví thanh toán của bạn tùy theo thời gian xử lý của ngân hàng. Cảm ơn bạn đã tin tưởng PhoneHub!");

        ChatSendRequest req = new ChatSendRequest();
        req.setRoomId(roomId);
        req.setSenderRole("ADMIN");
        req.setSenderName("Hoàn tiền · PhoneHub");
        req.setContent(body.toString());
        return sendMessage(req);
    }

    /**
     * Gửi tin nhắn hệ thống tự động (Thu cũ đổi mới / Đổi trả RMA) tới khách hàng.
     */
    @Transactional
    public ChatMessageDto sendSystemNotification(Long userId, String senderTitle, String content) {
        if (userId == null || content == null || content.isBlank()) {
            return null;
        }
        ChatSendRequest req = new ChatSendRequest();
        req.setRoomId("user-" + userId);
        req.setSenderRole("ADMIN");
        req.setSenderName(senderTitle != null && !senderTitle.isBlank() ? senderTitle : "Thông báo · PhoneHub");
        req.setContent(content);
        return sendMessage(req);
    }

    private String formatVnd(BigDecimal amount) {
        if (amount == null) return "0₫";
        NumberFormat nf = NumberFormat.getInstance(new Locale("vi", "VN"));
        return nf.format(amount) + "₫";
    }

    @Transactional(readOnly = true)
    public List<ChatMessageDto> getRoomMessages(String roomId) {
        return chatMessageRepository.findByRoomIdOrderByCreatedAtAsc(roomId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public long getCustomerUnreadCount(String roomId) {
        return chatMessageRepository.countByRoomIdAndSenderRoleAndReadByCustomerFalse(roomId, "ADMIN");
    }

    @Transactional
    public void markRoomAsReadByCustomer(String roomId) {
        chatMessageRepository.markRoomAsReadByCustomer(roomId);
    }

    @Transactional(readOnly = true)
    public List<ChatRoomSummaryDto> getAdminRooms() {
        List<String> roomIds = chatMessageRepository.findDistinctRoomIds();
        return roomIds.stream()
                .map(roomId -> {
                    ChatMessage last = chatMessageRepository.findTop1ByRoomIdOrderByCreatedAtDesc(roomId);
                    long unread = chatMessageRepository.countByRoomIdAndSenderRoleAndReadByAdminFalse(roomId, "CUSTOMER");
                    List<ChatMessage> history = chatMessageRepository.findByRoomIdOrderByCreatedAtAsc(roomId);
                    String customerName = history.stream()
                            .filter(m -> "CUSTOMER".equals(m.getSenderRole()))
                            .map(ChatMessage::getSenderName)
                            .findFirst()
                            .orElse(roomId);
                    return new ChatRoomSummaryDto(
                            roomId,
                            customerName,
                            last != null ? last.getContent() : "",
                            last != null ? last.getCreatedAt() : null,
                            unread
                    );
                })
                .sorted(Comparator.comparing(ChatRoomSummaryDto::lastMessageAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    @Transactional(readOnly = true)
    public CustomerChatContextDto getCustomerContext(String roomId) {
        if (roomId == null || !roomId.startsWith("user-") || userRepository == null) {
            throw new ResourceNotFoundException("Không tìm thấy ngữ cảnh khách hàng cho phòng " + roomId);
        }
        Long userId;
        try {
            userId = Long.parseLong(roomId.substring("user-".length()));
        } catch (NumberFormatException ex) {
            throw new BadRequestException("Mã phòng chat không hợp lệ: " + roomId);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khách hàng #" + userId));

        List<Order> orders = orderRepository != null
                ? orderRepository.findByUserIdOrderByCreatedAtDesc(userId)
                : List.of();
        int completedCount = (int) orders.stream().filter(o -> o.getStatus() == OrderStatus.COMPLETED).count();
        BigDecimal computedSpent = orders.stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED)
                .map(Order::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalSpent = user.getTotalSpent() != null && user.getTotalSpent().compareTo(computedSpent) > 0
                ? user.getTotalSpent() : computedSpent;

        int activeReservations = reservationRepository != null
                ? (int) reservationRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(r -> r.getStatus() == StockReservation.ReservationStatus.ACTIVE).count()
                : 0;
        int activeWarranties = warrantyRepository != null
                ? (int) warrantyRepository.findByUserIdOrderByActivatedAtDesc(userId).stream()
                .filter(w -> w.getStatus() == DeviceWarranty.WarrantyStatus.ACTIVE).count()
                : 0;

        List<CustomerChatContextDto.RecentOrderSummary> recentOrders = orders.stream()
                .limit(5)
                .map(o -> {
                    int itemCount = o.getItems() != null ? o.getItems().stream().mapToInt(OrderItem::getQuantity).sum() : 0;
                    String primaryItem = (o.getItems() != null && !o.getItems().isEmpty())
                            ? o.getItems().get(0).getProductName()
                            : "Đơn hàng PhoneHub";
                    return new CustomerChatContextDto.RecentOrderSummary(
                            o.getId(),
                            o.getOrderCode(),
                            o.getStatus().name(),
                            o.getTotalAmount(),
                            itemCount,
                            primaryItem,
                            o.getCreatedAt()
                    );
                })
                .toList();

        MembershipTier tier = user.getMembershipTier() != null ? user.getMembershipTier() : MembershipTier.MEMBER;
        return new CustomerChatContextDto(
                roomId,
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getAddress(),
                tier.name(),
                tier.getDisplayName(),
                user.getLoyaltyPoints() != null ? user.getLoyaltyPoints() : 0,
                totalSpent,
                orders.size(),
                completedCount,
                activeReservations,
                activeWarranties,
                user.getCreatedAt(),
                recentOrders
        );
    }

    @Transactional
    public void markRoomAsRead(String roomId) {
        chatMessageRepository.markRoomAsReadByAdmin(roomId);
    }

    public ChatMessageDto toDto(ChatMessage m) {
        return new ChatMessageDto(
                m.getId(),
                m.getRoomId(),
                m.getSenderId(),
                m.getSenderName(),
                m.getSenderRole(),
                m.getContent(),
                m.getProductId(),
                m.getProductName(),
                m.getProductThumbnail(),
                m.getProductPrice(),
                m.isReadByAdmin(),
                m.isReadByCustomer(),
                m.getCreatedAt()
        );
    }
}
