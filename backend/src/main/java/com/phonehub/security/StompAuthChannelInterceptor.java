package com.phonehub.security;

import com.phonehub.entity.User;
import com.phonehub.repository.UserRepository;
import org.springframework.lang.NonNull;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.security.Principal;

/**
 * Xác thực & phân quyền STOMP WebSocket bằng JWT ngay tại lớp inbound channel:
 * - CONNECT: kiểm tra Bearer JWT hợp lệ & tài khoản đang hoạt động, gắn Principal vào phiên STOMP.
 * - SUBSCRIBE: chặn khách hàng đăng ký /topic/admin/** hoặc phòng chat của người khác (/topic/chat/user-{otherId}).
 * - SEND: yêu cầu phiên đã xác thực Principal (không chấp nhận gửi ẩn danh).
 */
@Component
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final UserRepository userRepository;

    public StompAuthChannelInterceptor(
            JwtService jwtService,
            CustomUserDetailsService userDetailsService,
            UserRepository userRepository
    ) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.userRepository = userRepository;
    }

    @Override
    public Message<?> preSend(@NonNull Message<?> message, @NonNull MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        if (command == StompCommand.CONNECT) {
            authenticateConnect(accessor);
        } else if (command == StompCommand.SUBSCRIBE) {
            authorizeSubscribe(accessor);
        } else if (command == StompCommand.SEND) {
            if (accessor.getUser() == null) {
                throw new AccessDeniedException("Phiên WebSocket chưa được xác thực");
            }
        }
        return message;
    }

    private void authenticateConnect(StompHeaderAccessor accessor) {
        String authHeader = accessor.getFirstNativeHeader("Authorization");
        if (authHeader == null) {
            authHeader = accessor.getFirstNativeHeader("authorization");
        }
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new AccessDeniedException("Thiếu token JWT khi kết nối WebSocket");
        }

        String token = authHeader.substring(7).trim();
        try {
            String email = jwtService.extractUsername(token);
            if (email == null) {
                throw new AccessDeniedException("Token JWT không hợp lệ");
            }
            UserDetails userDetails = userDetailsService.loadUserByUsername(email);
            if (!userDetails.isEnabled() || !jwtService.isTokenValid(token, userDetails)) {
                throw new AccessDeniedException("Token JWT đã hết hạn hoặc tài khoản đã bị khóa");
            }

            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    userDetails,
                    null,
                    userDetails.getAuthorities()
            );
            accessor.setUser(auth);
        } catch (AccessDeniedException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AccessDeniedException("Xác thực WebSocket thất bại");
        }
    }

    private void authorizeSubscribe(StompHeaderAccessor accessor) {
        Principal principal = accessor.getUser();
        if (principal == null) {
            throw new AccessDeniedException("Vui lòng xác thực trước khi đăng ký kênh WebSocket");
        }

        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }

        User user = userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new AccessDeniedException("Tài khoản không tồn tại"));

        if (destination.startsWith("/topic/admin/")) {
            if (!user.getRole().isAdminPortal()) {
                throw new AccessDeniedException("Chỉ Quản trị viên / Nhân viên mới được theo dõi kênh Admin");
            }
            return;
        }

        if (destination.startsWith("/topic/chat/")) {
            if (user.getRole().isAdminPortal()) {
                return;
            }
            String roomId = destination.substring("/topic/chat/".length());
            String ownRoom = "user-" + user.getId();
            if (!ownRoom.equals(roomId)) {
                throw new AccessDeniedException("Bạn không có quyền theo dõi phòng chat của người dùng khác");
            }
            return;
        }

        if (destination.startsWith("/topic/orders/")) {
            if (user.getRole().isAdminPortal()) {
                return;
            }
            String target = destination.substring("/topic/orders/".length());
            String ownChannel = "user-" + user.getId();
            if (!ownChannel.equals(target)) {
                throw new AccessDeniedException("Bạn không có quyền theo dõi thông báo đơn hàng của người dùng khác");
            }
        }
    }
}
