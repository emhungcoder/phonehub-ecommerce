package com.phonehub.security;

import com.phonehub.entity.Role;
import com.phonehub.entity.User;
import com.phonehub.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StompAuthChannelInterceptorTest {

    @Mock private JwtService jwtService;
    @Mock private CustomUserDetailsService userDetailsService;
    @Mock private UserRepository userRepository;
    @Mock private MessageChannel channel;

    private StompAuthChannelInterceptor interceptor;

    @BeforeEach
    void setUp() {
        interceptor = new StompAuthChannelInterceptor(jwtService, userDetailsService, userRepository);
    }

    @Test
    void connectRejectsMissingJwtHeader() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setLeaveMutable(true);
        Message<byte[]> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg, channel));
    }

    @Test
    void connectAttachesPrincipalWhenJwtIsValid() {
        UserDetails details = new org.springframework.security.core.userdetails.User(
                "user@phonehub.vn", "pw", true, true, true, true,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))
        );
        when(jwtService.extractUsername("valid-jwt")).thenReturn("user@phonehub.vn");
        when(userDetailsService.loadUserByUsername("user@phonehub.vn")).thenReturn(details);
        when(jwtService.isTokenValid("valid-jwt", details)).thenReturn(true);

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setNativeHeader("Authorization", "Bearer valid-jwt");
        accessor.setLeaveMutable(true);
        Message<byte[]> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        interceptor.preSend(msg, channel);

        assertNotNull(accessor.getUser());
        assertEquals("user@phonehub.vn", accessor.getUser().getName());
    }

    @Test
    void subscribeBlocksCustomerFromAdminAndOtherRoomsButAllowsOwnRoom() {
        User customer = new User("Minh Anh", "user@phonehub.vn", "pw", "0912", "HCM", Role.ROLE_USER);
        customer.setId(2L);
        when(userRepository.findByEmail("user@phonehub.vn")).thenReturn(Optional.of(customer));

        var principal = new UsernamePasswordAuthenticationToken("user@phonehub.vn", null, List.of());

        // Blocked: Admin channel
        StompHeaderAccessor adminSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        adminSub.setUser(principal);
        adminSub.setDestination("/topic/admin/chats");
        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(MessageBuilder.createMessage(new byte[0], adminSub.getMessageHeaders()), channel));

        // Blocked: Other user's room
        StompHeaderAccessor otherSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        otherSub.setUser(principal);
        otherSub.setDestination("/topic/chat/user-99");
        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(MessageBuilder.createMessage(new byte[0], otherSub.getMessageHeaders()), channel));

        // Allowed: Own room
        StompHeaderAccessor ownSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        ownSub.setUser(principal);
        ownSub.setDestination("/topic/chat/user-2");
        assertDoesNotThrow(() ->
                interceptor.preSend(MessageBuilder.createMessage(new byte[0], ownSub.getMessageHeaders()), channel));

        // Blocked: Other user's order notifications
        StompHeaderAccessor otherOrderSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        otherOrderSub.setUser(principal);
        otherOrderSub.setDestination("/topic/orders/user-99");
        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(MessageBuilder.createMessage(new byte[0], otherOrderSub.getMessageHeaders()), channel));

        // Allowed: Own order notifications
        StompHeaderAccessor ownOrderSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        ownOrderSub.setUser(principal);
        ownOrderSub.setDestination("/topic/orders/user-2");
        assertDoesNotThrow(() ->
                interceptor.preSend(MessageBuilder.createMessage(new byte[0], ownOrderSub.getMessageHeaders()), channel));
    }

    @Test
    void subscribeAllowsStaffToMonitorAdminChats() {
        User staff = new User("Thu Ha", "staff@phonehub.vn", "pw", "0902", "HCM", Role.ROLE_STAFF);
        staff.setId(3L);
        when(userRepository.findByEmail("staff@phonehub.vn")).thenReturn(Optional.of(staff));

        var principal = new UsernamePasswordAuthenticationToken("staff@phonehub.vn", null, List.of());

        StompHeaderAccessor staffSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        staffSub.setUser(principal);
        staffSub.setDestination("/topic/admin/chats");

        assertDoesNotThrow(() ->
                interceptor.preSend(MessageBuilder.createMessage(new byte[0], staffSub.getMessageHeaders()), channel));
    }
}
