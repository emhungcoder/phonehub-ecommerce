package com.phonehub.service;

import com.phonehub.dto.ChatMessageDto;
import com.phonehub.dto.ChatRoomSummaryDto;
import com.phonehub.dto.ChatSendRequest;
import com.phonehub.entity.ChatMessage;
import com.phonehub.entity.Role;
import com.phonehub.entity.User;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.ChatMessageRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
public class ChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final UserService userService;

    public ChatService(
            ChatMessageRepository chatMessageRepository,
            SimpMessagingTemplate messagingTemplate,
            UserService userService
    ) {
        this.chatMessageRepository = chatMessageRepository;
        this.messagingTemplate = messagingTemplate;
        this.userService = userService;
    }

    public void assertCanAccessRoom(String userEmail, String roomId) {
        User user = userService.getEntityByEmail(userEmail);
        if (user.getRole() == Role.ROLE_ADMIN) {
            return;
        }
        String ownRoom = "user-" + user.getId();
        if (!ownRoom.equals(roomId)) {
            throw new BadRequestException("Bạn không có quyền truy cập phòng chat này");
        }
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
