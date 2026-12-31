package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerRetentionAndAfterSalesTest {

    @Mock private UserAddressRepository addressRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserService userService;
    @Mock private WishlistRepository wishlistRepository;
    @Mock private ProductRepository productRepository;
    @Mock private ProductService productService;
    @Mock private TradeInRequestRepository tradeInRepository;
    @Mock private RmaRequestRepository rmaRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private ChatMessageRepository chatMessageRepository;
    @Mock private OrderService orderService;
    @Mock private ActivityLogService activityLogService;
    @Mock private ChatService chatService;

    @Test
    void addressBookAutoDefaultsFirstAddressAndPromotesNextOnDelete() {
        UserAddressService service = new UserAddressService(addressRepository, userRepository, userService);
        User user = new User("Minh", "minh@gmail.com", "pw", "0900", "old", Role.ROLE_USER);
        user.setId(5L);

        when(userService.getEntityByEmail("minh@gmail.com")).thenReturn(user);
        when(addressRepository.countByUserId(5L)).thenReturn(0L);
        when(addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(5L)).thenReturn(List.of());
        when(addressRepository.save(any(UserAddress.class))).thenAnswer(inv -> {
            UserAddress a = inv.getArgument(0);
            if (a.getId() == null) a.setId(1L);
            return a;
        });

        UserAddressRequest req = new UserAddressRequest();
        req.setRecipientName("Minh");
        req.setPhone("0912345678");
        req.setAddressLine("128 Nguyen Hue, Q1");
        req.setDefault(false);

        UserAddressDto created = service.createAddress("minh@gmail.com", req);
        assertTrue(created.isDefault());
        assertEquals("128 Nguyen Hue, Q1", user.getAddress());

        // Deleting default promotes remaining address
        UserAddress addr1 = new UserAddress();
        addr1.setId(1L);
        addr1.setUser(user);
        addr1.setDefault(true);
        UserAddress addr2 = new UserAddress();
        addr2.setId(2L);
        addr2.setUser(user);
        addr2.setAddressLine("216 Vo Van Ngan, Thu Duc");
        addr2.setPhone("0988777666");
        addr2.setDefault(false);

        when(addressRepository.findByIdAndUserId(1L, 5L)).thenReturn(Optional.of(addr1));
        when(addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(5L)).thenReturn(List.of(addr2));

        service.deleteAddress("minh@gmail.com", 1L);
        assertTrue(addr2.isDefault());
        assertEquals("216 Vo Van Ngan, Thu Duc", user.getAddress());
    }

    @Test
    void wishlistToggleAddsThenRemoves() {
        WishlistService service = new WishlistService(wishlistRepository, productRepository, userService, productService);
        User user = new User("Minh", "minh@gmail.com", "pw", "0900", "Q1", Role.ROLE_USER);
        user.setId(5L);
        Product product = new Product();
        product.setId(10L);
        product.setActive(true);

        when(userService.getEntityByEmail("minh@gmail.com")).thenReturn(user);
        when(wishlistRepository.findByUserIdAndProductId(5L, 10L)).thenReturn(Optional.empty());
        when(productRepository.findById(10L)).thenReturn(Optional.of(product));
        when(wishlistRepository.countByUserId(5L)).thenReturn(1L);

        Map<String, Object> added = service.toggleWishlist("minh@gmail.com", 10L);
        assertEquals(true, added.get("wishlisted"));

        WishlistItem existing = new WishlistItem(user, product);
        when(wishlistRepository.findByUserIdAndProductId(5L, 10L)).thenReturn(Optional.of(existing));
        when(wishlistRepository.countByUserId(5L)).thenReturn(0L);

        Map<String, Object> removed = service.toggleWishlist("minh@gmail.com", 10L);
        assertEquals(false, removed.get("wishlisted"));
        verify(wishlistRepository).delete(existing);
    }

    @Test
    void tradeInEstimateCapsUpgradeBonusAndStatusUpdateNotifiesChat() {
        TradeInService service = new TradeInService(
                tradeInRepository, productRepository, userService, activityLogService, chatService);

        Product target = new Product();
        target.setId(1L);
        target.setName("iPhone 16 Pro Max");
        target.setPrice(BigDecimal.valueOf(20_000_000L)); // 10% cap = 2,000,000
        when(productRepository.findById(1L)).thenReturn(Optional.of(target));

        TradeInEstimateRequest estReq = new TradeInEstimateRequest();
        estReq.setDeviceModel("iPhone 15 Pro Max");
        estReq.setStorage("256GB");
        estReq.setBatteryHealth(TradeInRequest.BatteryHealth.ABOVE_90);
        estReq.setAppearanceCondition(TradeInRequest.AppearanceCondition.LIKE_NEW_99);
        estReq.setTargetProductId(1L);

        TradeInEstimateResponse est = service.estimate(estReq);
        assertEquals(BigDecimal.valueOf(2_000_000L), est.upgradeBonus());
        assertEquals(est.estimatedValue().add(est.upgradeBonus()), est.totalTradeInValue());

        User customer = new User("Minh", "minh@gmail.com", "pw", "0901", "Q1", Role.ROLE_USER);
        customer.setId(5L);
        User staff = new User("Thu Ha", "staff@phonehub.vn", "pw", "0902", "Q1", Role.ROLE_STAFF);

        TradeInRequest saved = new TradeInRequest();
        saved.setId(100L);
        saved.setRequestCode("TI-20270101-1001");
        saved.setUser(customer);
        saved.setDeviceModel("iPhone 15 Pro Max");
        saved.setStorage("256GB");
        saved.setStatus(TradeInRequest.TradeInStatus.PENDING);
        saved.setTotalTradeInValue(est.totalTradeInValue());

        when(tradeInRepository.findById(100L)).thenReturn(Optional.of(saved));
        when(userService.getEntityByEmail("staff@phonehub.vn")).thenReturn(staff);
        when(tradeInRepository.save(any(TradeInRequest.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateTradeInStatusRequest updateReq = new UpdateTradeInStatusRequest();
        updateReq.setStatus(TradeInRequest.TradeInStatus.APPROVED);
        updateReq.setFinalQuotedValue(BigDecimal.valueOf(24_000_000L));
        updateReq.setAdminNote("Mời khách ghé showroom");

        TradeInDto dto = service.updateStatus(100L, updateReq, "staff@phonehub.vn");
        assertEquals("APPROVED", dto.status());
        verify(chatService).sendSystemNotification(eq(5L), contains("Thu cũ"), contains("TI-20270101-1001"));
    }

    @Test
    void rmaEnforcesCompletedOrder7DayWindowAndTransitions() {
        RmaService service = new RmaService(rmaRepository, orderRepository, userService, activityLogService, chatService);

        User user = new User("Minh", "minh@gmail.com", "pw", "0901", "Q1", Role.ROLE_USER);
        user.setId(5L);
        User staff = new User("Thu Ha", "staff@phonehub.vn", "pw", "0902", "Q1", Role.ROLE_STAFF);

        Order pendingOrder = new Order();
        pendingOrder.setId(10L);
        pendingOrder.setUser(user);
        pendingOrder.setStatus(OrderStatus.PENDING);

        Order oldCompleted = new Order();
        oldCompleted.setId(11L);
        oldCompleted.setOrderCode("PH-OLD");
        oldCompleted.setUser(user);
        oldCompleted.setStatus(OrderStatus.COMPLETED);
        oldCompleted.setCompletedAt(LocalDateTime.now().minusDays(10));
        OrderItem item = new OrderItem();
        item.setProductId(99L);
        item.setProductName("Galaxy S24 Ultra");
        item.setItemType("PHONE");
        oldCompleted.addItem(item);

        when(userService.getEntityByEmail("minh@gmail.com")).thenReturn(user);
        when(orderRepository.findById(10L)).thenReturn(Optional.of(pendingOrder));
        when(orderRepository.findById(11L)).thenReturn(Optional.of(oldCompleted));

        CreateRmaRequest reqPending = new CreateRmaRequest();
        reqPending.setOrderId(10L);
        reqPending.setProductId(99L);
        reqPending.setRequestType(RmaRequest.RequestType.WARRANTY_REPAIR);
        reqPending.setReason("Lỗi loa ngoài");
        assertThrows(BadRequestException.class, () -> service.createRequest("minh@gmail.com", reqPending));

        CreateRmaRequest reqLateReturn = new CreateRmaRequest();
        reqLateReturn.setOrderId(11L);
        reqLateReturn.setProductId(99L);
        reqLateReturn.setRequestType(RmaRequest.RequestType.RETURN_7D);
        reqLateReturn.setReason("Muốn đổi trả sau 10 ngày");
        assertThrows(BadRequestException.class, () -> service.createRequest("minh@gmail.com", reqLateReturn));

        RmaRequest rma = new RmaRequest();
        rma.setId(20L);
        rma.setRmaCode("RMA-20270101-2000");
        rma.setUser(user);
        rma.setOrderId(11L);
        rma.setOrderCode("PH-OLD");
        rma.setProductId(99L);
        rma.setProductName("Galaxy S24 Ultra");
        rma.setRequestType(RmaRequest.RequestType.WARRANTY_REPAIR);
        rma.setStatus(RmaRequest.RmaStatus.REQUESTED);

        when(rmaRepository.findById(20L)).thenReturn(Optional.of(rma));
        when(userService.getEntityByEmail("staff@phonehub.vn")).thenReturn(staff);

        // Cannot skip REQUESTED -> RESOLVED
        UpdateRmaStatusRequest bad = new UpdateRmaStatusRequest();
        bad.setStatus(RmaRequest.RmaStatus.RESOLVED);
        assertThrows(BadRequestException.class, () -> service.updateStatus(20L, bad, "staff@phonehub.vn"));

        // Can approve REQUESTED -> APPROVED
        when(rmaRepository.save(any(RmaRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        UpdateRmaStatusRequest good = new UpdateRmaStatusRequest();
        good.setStatus(RmaRequest.RmaStatus.APPROVED);
        RmaDto updated = service.updateStatus(20L, good, "staff@phonehub.vn");
        assertEquals("APPROVED", updated.status());
        verify(chatService).sendSystemNotification(eq(5L), contains("Đổi trả"), contains("RMA-20270101-2000"));
    }

    @Test
    void exportOrdersCsvIncludesUtf8BomHeadersAndEscapesQuotes() {
        AdminDashboardService dashboardService = new AdminDashboardService(
                orderRepository, orderItemRepository, productRepository, userRepository,
                chatMessageRepository, orderService, productService, tradeInRepository, rmaRepository
        );

        Order o = new Order();
        o.setOrderCode("PH-CSV-001");
        o.setShippingName("Nguyễn \"An\", Minh");
        o.setShippingPhone("0912345678");
        o.setShippingAddress("Q1, TP.HCM");
        o.setPaymentMethod(PaymentMethod.COD);
        o.setStatus(OrderStatus.COMPLETED);
        o.setRefundStatus(RefundStatus.NONE);
        o.setSubtotal(BigDecimal.valueOf(10_000_000L));
        o.setTotalAmount(BigDecimal.valueOf(10_000_000L));
        o.setCreatedAt(LocalDateTime.now());
        when(orderRepository.findAll()).thenReturn(List.of(o));

        byte[] bytes = dashboardService.exportOrdersCsv(null, null, null);
        String csv = new String(bytes, StandardCharsets.UTF_8);
        assertTrue(csv.startsWith("\uFEFFMã đơn,Ngày đặt,Khách hàng"));
        assertTrue(csv.contains("\"PH-CSV-001\""));
        assertTrue(csv.contains("\"Nguyễn \"\"An\"\", Minh\""));
    }
}
