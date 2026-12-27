package com.phonehub.controller;

import com.phonehub.dto.ChatMessageDto;
import com.phonehub.dto.ChatRoomSummaryDto;
import com.phonehub.dto.ChatSendRequest;
import com.phonehub.dto.CustomerChatContextDto;
import com.phonehub.service.ChatService;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    /** WebSocket STOMP endpoint: client sends to /app/chat.send (authenticated via StompAuthChannelInterceptor) */
    @MessageMapping("/chat.send")
    public void handleStompMessage(@Payload ChatSendRequest request, Principal principal) {
        if (principal == null || request.getRoomId() == null || !request.getRoomId().startsWith("user-")) {
            return;
        }
        chatService.sendAuthenticatedMessage(principal.getName(), request);
    }

    @GetMapping("/api/chat/rooms/{roomId}/messages")
    public ResponseEntity<List<ChatMessageDto>> getRoomMessages(
            @PathVariable String roomId,
            Authentication authentication
    ) {
        chatService.assertCanAccessRoom(authentication.getName(), roomId);
        return ResponseEntity.ok(chatService.getRoomMessages(roomId));
    }

    @PostMapping("/api/chat/rooms/{roomId}/messages")
    public ResponseEntity<ChatMessageDto> sendRestMessage(
            @PathVariable String roomId,
            @RequestBody ChatSendRequest request,
            Authentication authentication
    ) {
        request.setRoomId(roomId);
        return ResponseEntity.ok(chatService.sendAuthenticatedMessage(authentication.getName(), request));
    }

    @GetMapping("/api/chat/rooms/{roomId}/unread")
    public ResponseEntity<Map<String, Long>> getCustomerUnread(
            @PathVariable String roomId,
            Authentication authentication
    ) {
        chatService.assertCanAccessRoom(authentication.getName(), roomId);
        return ResponseEntity.ok(Map.of("unreadCount", chatService.getCustomerUnreadCount(roomId)));
    }

    @PatchMapping("/api/chat/rooms/{roomId}/read-customer")
    public ResponseEntity<Map<String, String>> markReadByCustomer(
            @PathVariable String roomId,
            Authentication authentication
    ) {
        chatService.assertCanAccessRoom(authentication.getName(), roomId);
        chatService.markRoomAsReadByCustomer(roomId);
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu khách hàng đã đọc"));
    }

    @GetMapping("/api/admin/chats/rooms")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<List<ChatRoomSummaryDto>> getAdminRooms() {
        return ResponseEntity.ok(chatService.getAdminRooms());
    }

    @GetMapping("/api/admin/chats/rooms/{roomId}/context")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<CustomerChatContextDto> getCustomerContext(@PathVariable String roomId) {
        return ResponseEntity.ok(chatService.getCustomerContext(roomId));
    }

    @PatchMapping("/api/admin/chats/rooms/{roomId}/read")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'STAFF')")
    public ResponseEntity<Map<String, String>> markAsRead(@PathVariable String roomId) {
        chatService.markRoomAsRead(roomId);
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu đã đọc"));
    }
}
