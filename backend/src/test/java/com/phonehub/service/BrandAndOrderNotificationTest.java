package com.phonehub.service;

import com.phonehub.dto.BrandDto;
import com.phonehub.dto.BrandRequest;
import com.phonehub.dto.ChatMessageDto;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BrandAndOrderNotificationTest {

    @Mock private BrandRepository brandRepository;
    @Mock private ProductRepository productRepository;
    @Mock private ActivityLogService activityLogService;

    @Mock private OrderRepository orderRepository;
    @Mock private AccessoryRepository accessoryRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserService userService;
    @Mock private VoucherService voucherService;
    @Mock private AccessoryService accessoryService;
    @Mock private WarrantyService warrantyService;
    @Mock private InvoicePdfService invoicePdfService;
    @Mock private ChatMessageRepository chatMessageRepository;
    @Mock private SimpMessagingTemplate messagingTemplate;

    @Test
    void brandCrudCreatesRenamesProductsAndPreventsDeletingInUseBrand() {
        BrandService service = new BrandService(brandRepository, productRepository, activityLogService);

        when(brandRepository.existsByNameIgnoreCase("Nothing")).thenReturn(false);
        when(brandRepository.existsBySlug("nothing")).thenReturn(false);
        when(brandRepository.save(any(Brand.class))).thenAnswer(inv -> {
            Brand b = inv.getArgument(0);
            if (b.getId() == null) b.setId(15L);
            return b;
        });

        BrandRequest createReq = new BrandRequest();
        createReq.setName("Nothing");
        createReq.setType(Brand.BrandType.PHONE);
        createReq.setTagline("Thiết kế trong suốt độc bản");
        createReq.setSortOrder(9);

        BrandDto created = service.createBrand(createReq);
        assertEquals("Nothing", created.name());
        assertEquals("nothing", created.slug());
        assertEquals("PHONE", created.type());

        // Rename brand -> synchronizes existing products
        Brand existing = new Brand("Anker", "anker", Brand.BrandType.ACCESSORY, "Sạc GaN", 8);
        existing.setId(20L);
        Product linked = new Product();
        linked.setId(5L);
        linked.setBrand("Anker");
        linked.setCategory("CHARGER");

        when(brandRepository.findById(20L)).thenReturn(Optional.of(existing));
        when(brandRepository.findByNameIgnoreCase("Anker VN")).thenReturn(Optional.empty());
        when(brandRepository.existsBySlug("anker-vn")).thenReturn(false);
        when(productRepository.findByBrandIgnoreCase("Anker")).thenReturn(List.of(linked));
        when(productRepository.findAll()).thenReturn(List.of(linked));

        BrandRequest renameReq = new BrandRequest();
        renameReq.setName("Anker VN");
        renameReq.setType(Brand.BrandType.ACCESSORY);
        renameReq.setTagline("Anker chính hãng");
        BrandDto updated = service.updateBrand(20L, renameReq);

        assertEquals("Anker VN", updated.name());
        assertEquals("Anker VN", linked.getBrand());
        verify(productRepository).saveAll(List.of(linked));

        // Delete blocked while products exist
        when(productRepository.countByBrandIgnoreCase("Anker VN")).thenReturn(1L);
        assertThrows(BadRequestException.class, () -> service.deleteBrand(20L));

        // Delete succeeds when no products reference the brand
        when(productRepository.countByBrandIgnoreCase("Anker VN")).thenReturn(0L);
        assertDoesNotThrow(() -> service.deleteBrand(20L));
        verify(brandRepository).delete(existing);
    }

    @Test
    void updatingOrderStatusAutomaticallySendsUnreadChatNotificationToCustomer() {
        ChatService chatService = new ChatService(chatMessageRepository, messagingTemplate, userService);
        OrderService orderService = new OrderService(
                orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService,
                warrantyService, invoicePdfService, activityLogService, chatService
        );

        User customer = new User("Minh Anh", "user@phonehub.vn", "pw", "0912345678", "Q1 HCM", Role.ROLE_USER);
        customer.setId(2L);
        customer.setLoyaltyPoints(0);
        customer.setTotalSpent(BigDecimal.ZERO);
        customer.setMembershipTier(MembershipTier.SILVER);

        Order order = new Order();
        order.setId(90L);
        order.setOrderCode("PH-20261227-9090");
        order.setUser(customer);
        order.setShippingName("Minh Anh");
        order.setShippingPhone("0912345678");
        order.setShippingAddress("128 Nguyen Hue, Q1");
        order.setStatus(OrderStatus.PENDING);
        order.setTotalAmount(BigDecimal.valueOf(32_990_000L));

        OrderItem item = new OrderItem();
        item.setProductId(1L);
        item.setItemType("PHONE");
        item.setProductName("iPhone 16 Pro Max");
        item.setUnitPrice(BigDecimal.valueOf(32_990_000L));
        item.setQuantity(1);
        order.addItem(item);

        when(orderRepository.findById(90L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(warrantyService.getByOrderId(90L)).thenReturn(List.of());
        when(chatMessageRepository.save(any(ChatMessage.class))).thenAnswer(inv -> {
            ChatMessage m = inv.getArgument(0);
            m.setId(777L);
            return m;
        });

        orderService.updateOrderStatus(90L, OrderStatus.SHIPPING);

        verify(chatMessageRepository, times(1)).save(argThat(msg ->
                "user-2".equals(msg.getRoomId())
                        && "ADMIN".equals(msg.getSenderRole())
                        && !msg.isReadByCustomer()
                        && msg.getContent().contains("PH-20261227-9090")
                        && Long.valueOf(1L).equals(msg.getProductId())
        ));
        verify(messagingTemplate).convertAndSend(eq("/topic/chat/user-2"), any(ChatMessageDto.class));
    }
}
