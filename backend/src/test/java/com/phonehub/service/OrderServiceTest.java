package com.phonehub.service;

import com.phonehub.dto.AdminOrderEventDto;
import com.phonehub.dto.ConfirmRefundRequest;
import com.phonehub.dto.CreateOrderRequest;
import com.phonehub.dto.CustomerOrderNotificationDto;
import com.phonehub.dto.OrderDto;
import com.phonehub.dto.OrderItemRequest;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private ProductRepository productRepository;
    @Mock private AccessoryRepository accessoryRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserService userService;
    @Mock private WarrantyService warrantyService;
    @Mock private InvoicePdfService invoicePdfService;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private ActivityLogService activityLogService;
    @Mock private ChatService chatService;

    private VoucherService voucherService;
    private AccessoryService accessoryService;
    private OrderService orderService;

    @BeforeEach
    void setUp() {
        voucherService = new VoucherService(voucherRepository, userService);
        accessoryService = new AccessoryService(accessoryRepository, productRepository);
        orderService = new OrderService(
                orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService, warrantyService, invoicePdfService
        );
    }

    @Test
    void createOrderCalculatesCombo15PercentVoucherAndPointsAndCancelRefundsAll() {
        User user = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        user.setId(2L);
        user.setLoyaltyPoints(200);
        user.setTotalSpent(BigDecimal.ZERO);
        user.setMembershipTier(MembershipTier.SILVER);

        Product phone = new Product();
        phone.setId(10L);
        phone.setName("iPhone 16 Pro Max");
        phone.setBrand("Apple");
        phone.setPrice(BigDecimal.valueOf(30_000_000L));
        phone.setOriginalPrice(BigDecimal.valueOf(32_000_000L));
        phone.setStock(10);
        phone.setSoldCount(5);
        phone.setActive(true);

        Accessory charger = new Accessory("Sạc Apple 35W", "CHARGER", "Apple", BigDecimal.valueOf(1_000_000L), 20, "PD");
        charger.setId(99L);

        Voucher voucher = new Voucher();
        voucher.setCode("WELCOME500K");
        voucher.setDiscountType(Voucher.DiscountType.FIXED);
        voucher.setDiscountValue(BigDecimal.valueOf(500_000L));
        voucher.setMinOrderAmount(BigDecimal.valueOf(5_000_000L));
        voucher.setMinTier(MembershipTier.SILVER);
        voucher.setUsageLimit(100);
        voucher.setUsedCount(3);
        voucher.setExpiresAt(LocalDateTime.now().plusDays(30));
        voucher.setActive(true);

        when(userService.getEntityByEmail("user@phonehub.vn")).thenReturn(user);
        when(productRepository.findById(10L)).thenReturn(Optional.of(phone));
        when(accessoryRepository.findById(99L)).thenReturn(Optional.of(charger));
        when(voucherRepository.findByCodeIgnoreCase("WELCOME500K")).thenReturn(Optional.of(voucher));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) o.setId(500L);
            return o;
        });
        when(warrantyService.getByOrderId(500L)).thenReturn(List.of());

        OrderItemRequest itemReq = new OrderItemRequest();
        itemReq.setProductId(10L);
        itemReq.setQuantity(1);

        CreateOrderRequest req = new CreateOrderRequest();
        req.setShippingName("Minh Anh");
        req.setShippingPhone("0912345678");
        req.setShippingAddress("Q1, HCM");
        req.setPaymentMethod(PaymentMethod.COD);
        req.setVoucherCode("WELCOME500K");
        req.setPointsToUse(100); // 100,000 VND
        req.setAccessoryIds(List.of(99L)); // 1,000,000 -> -15% = 850,000 (150,000 savings)
        req.setItems(List.of(itemReq));

        OrderDto created = orderService.createOrder("user@phonehub.vn", req);

        // Phone 30,000,000 + Accessory combo 850,000 = 30,850,000
        assertEquals(BigDecimal.valueOf(30_850_000L), created.getSubtotal());
        assertEquals(BigDecimal.valueOf(150_000L), created.getComboDiscount());
        assertEquals(BigDecimal.valueOf(500_000L), created.getVoucherDiscount());
        assertEquals(100, created.getPointsUsed());
        assertEquals(BigDecimal.valueOf(100_000L), created.getPointsDiscount());
        // 30,850,000 - 500,000 - 100,000 + 0 shipping = 30,250,000
        assertEquals(BigDecimal.valueOf(30_250_000L), created.getTotalAmount());
        assertEquals(9, phone.getStock());
        assertEquals(19, charger.getStock());
        assertEquals(100, user.getLoyaltyPoints());
        assertEquals(4, voucher.getUsedCount());

        // Now cancel order and verify FULL transactional refund
        Order savedEntity = new Order();
        savedEntity.setId(500L);
        savedEntity.setOrderCode(created.getOrderCode());
        savedEntity.setUser(user);
        savedEntity.setStatus(OrderStatus.PENDING);
        savedEntity.setVoucherCode("WELCOME500K");
        savedEntity.setPointsUsed(100);
        savedEntity.setTotalAmount(created.getTotalAmount());
        OrderItem phoneItem = new OrderItem();
        phoneItem.setProductId(10L);
        phoneItem.setItemType("PHONE");
        phoneItem.setQuantity(1);
        OrderItem accItem = new OrderItem();
        accItem.setProductId(99L);
        accItem.setItemType("ACCESSORY");
        accItem.setQuantity(1);
        savedEntity.addItem(phoneItem);
        savedEntity.addItem(accItem);

        when(orderRepository.findById(500L)).thenReturn(Optional.of(savedEntity));

        OrderDto cancelled = orderService.cancelUserOrder("user@phonehub.vn", 500L);

        assertEquals("CANCELLED", cancelled.getStatus());
        assertEquals(10, phone.getStock()); // phone stock restored
        assertEquals(20, charger.getStock()); // accessory stock restored
        assertEquals(200, user.getLoyaltyPoints()); // loyalty points refunded
        assertEquals(3, voucher.getUsedCount()); // voucher usage restored
    }

    @Test
    void completingOrderActivatesWarrantyAndUpgradesTier() {
        User user = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        user.setId(2L);
        user.setLoyaltyPoints(0);
        user.setTotalSpent(BigDecimal.ZERO);
        user.setMembershipTier(MembershipTier.SILVER);

        Order order = new Order();
        order.setId(600L);
        order.setOrderCode("PH-20261227-1001");
        order.setUser(user);
        order.setStatus(OrderStatus.SHIPPING);
        order.setTotalAmount(BigDecimal.valueOf(20_000_000L));

        when(orderRepository.findById(600L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(warrantyService.getByOrderId(600L)).thenReturn(List.of());

        OrderDto completed = orderService.updateOrderStatus(600L, OrderStatus.COMPLETED);

        assertEquals("COMPLETED", completed.getStatus());
        assertTrue(completed.isPaid());
        assertEquals(200, completed.getPointsEarned()); // 20,000,000 / 100,000
        assertEquals(200, user.getLoyaltyPoints());
        assertEquals(MembershipTier.GOLD, user.getMembershipTier()); // >= 15,000,000 -> GOLD
        verify(warrantyService, times(1)).activateWarrantyForOrder(order);
    }

    @Test
    void exclusiveOrderClaimPreventsSecondStaffFromClaimingOrUpdatingAndAllowsSuperAdminRelease() {
        OrderService wsOrderService = new OrderService(
                orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService,
                warrantyService, invoicePdfService, activityLogService, chatService, messagingTemplate
        );

        User customer = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        customer.setId(2L);
        User staffA = new User("Lê Thu Hà", "staffa@phonehub.vn", "hash", "0901", "HCM", Role.ROLE_STAFF);
        staffA.setId(10L);
        User staffB = new User("Trần Minh", "staffb@phonehub.vn", "hash", "0902", "HCM", Role.ROLE_STAFF);
        staffB.setId(11L);
        User superAdmin = new User("Super Admin", "admin@phonehub.vn", "hash", "0909", "HCM", Role.ROLE_SUPER_ADMIN);
        superAdmin.setId(1L);

        Order order = new Order();
        order.setId(700L);
        order.setOrderCode("PH-20261227-7000");
        order.setUser(customer);
        order.setShippingName("Minh Anh");
        order.setStatus(OrderStatus.PENDING);
        order.setTotalAmount(BigDecimal.valueOf(10_000_000L));

        when(orderRepository.findById(700L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(warrantyService.getByOrderId(700L)).thenReturn(List.of());
        when(userService.getEntityByEmail("staffa@phonehub.vn")).thenReturn(staffA);
        when(userService.getEntityByEmail("staffb@phonehub.vn")).thenReturn(staffB);
        when(userService.getEntityByEmail("admin@phonehub.vn")).thenReturn(superAdmin);

        // Staff A claims order
        OrderDto claimed = wsOrderService.claimOrder(700L, "staffa@phonehub.vn");
        assertEquals("staffa@phonehub.vn", claimed.getAssignedToEmail());
        assertEquals("Lê Thu Hà", claimed.getAssignedToName());
        verify(messagingTemplate).convertAndSend(eq("/topic/admin/orders"), (Object) argThat(obj ->
                obj instanceof AdminOrderEventDto e && "ORDER_CLAIMED".equals(e.eventType())
        ));

        // Staff B is blocked from claiming, updating status, or releasing
        assertThrows(BadRequestException.class, () -> wsOrderService.claimOrder(700L, "staffb@phonehub.vn"));
        assertThrows(BadRequestException.class, () -> wsOrderService.updateOrderStatus(700L, OrderStatus.SHIPPING, "staffb@phonehub.vn"));
        assertThrows(BadRequestException.class, () -> wsOrderService.releaseOrder(700L, "staffb@phonehub.vn"));

        // Super Admin can forcefully release the order
        OrderDto released = wsOrderService.releaseOrder(700L, "admin@phonehub.vn");
        assertNull(released.getAssignedToEmail());
        verify(messagingTemplate).convertAndSend(eq("/topic/admin/orders"), (Object) argThat(obj ->
                obj instanceof AdminOrderEventDto e && "ORDER_RELEASED".equals(e.eventType())
        ));

        // Staff B can now claim and update to SHIPPING
        wsOrderService.claimOrder(700L, "staffb@phonehub.vn");
        OrderDto shipped = wsOrderService.updateOrderStatus(700L, OrderStatus.SHIPPING, "staffb@phonehub.vn");
        assertEquals("SHIPPING", shipped.getStatus());
        assertEquals("staffb@phonehub.vn", shipped.getAssignedToEmail());
        verify(messagingTemplate).convertAndSend(eq("/topic/orders/user-2"), (Object) argThat(obj ->
                obj instanceof CustomerOrderNotificationDto n
                        && "ORDER_STATUS_UPDATED".equals(n.eventType())
                        && "SHIPPING".equals(n.status())
        ));
    }

    @Test
    void createOrderBroadcastsNewOrderEventToAdminTopic() {
        OrderService wsOrderService = new OrderService(
                orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService,
                warrantyService, invoicePdfService, activityLogService, chatService, messagingTemplate
        );

        User user = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        user.setId(2L);
        Product phone = new Product();
        phone.setId(10L);
        phone.setName("iPhone 16 Pro Max");
        phone.setCategory("PHONE");
        phone.setPrice(BigDecimal.valueOf(30_000_000L));
        phone.setStock(5);
        phone.setSoldCount(0);
        phone.setActive(true);

        when(userService.getEntityByEmail("user@phonehub.vn")).thenReturn(user);
        when(productRepository.findById(10L)).thenReturn(Optional.of(phone));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(888L);
            return o;
        });
        when(warrantyService.getByOrderId(888L)).thenReturn(List.of());

        OrderItemRequest itemReq = new OrderItemRequest();
        itemReq.setProductId(10L);
        itemReq.setQuantity(1);
        CreateOrderRequest req = new CreateOrderRequest();
        req.setShippingName("Minh Anh");
        req.setShippingPhone("0912345678");
        req.setShippingAddress("Q1, HCM");
        req.setPaymentMethod(PaymentMethod.COD);
        req.setItems(List.of(itemReq));

        wsOrderService.createOrder("user@phonehub.vn", req);

        verify(messagingTemplate).convertAndSend(eq("/topic/admin/orders"), (Object) argThat(obj ->
                obj instanceof AdminOrderEventDto e
                        && "NEW_ORDER".equals(e.eventType())
                        && Long.valueOf(888L).equals(e.orderId())
        ));
    }

    @Test
    void completedOrderCannotBeModifiedAnymore() {
        User user = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        user.setId(2L);
        Order order = new Order();
        order.setId(901L);
        order.setOrderCode("PH-20261227-0901");
        order.setUser(user);
        order.setStatus(OrderStatus.COMPLETED);

        when(orderRepository.findById(901L)).thenReturn(Optional.of(order));

        assertThrows(BadRequestException.class,
                () -> orderService.updateOrderStatus(901L, OrderStatus.CANCELLED));
    }

    @Test
    void strictStateMachineRejectsSkippingOrReversingStatus() {
        User user = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        user.setId(2L);

        Order pendingOrder = new Order();
        pendingOrder.setId(910L);
        pendingOrder.setOrderCode("PH-20261227-0910");
        pendingOrder.setUser(user);
        pendingOrder.setStatus(OrderStatus.PENDING);

        Order shippingOrder = new Order();
        shippingOrder.setId(911L);
        shippingOrder.setOrderCode("PH-20261227-0911");
        shippingOrder.setUser(user);
        shippingOrder.setStatus(OrderStatus.SHIPPING);

        when(orderRepository.findById(910L)).thenReturn(Optional.of(pendingOrder));
        when(orderRepository.findById(911L)).thenReturn(Optional.of(shippingOrder));

        assertThrows(BadRequestException.class,
                () -> orderService.updateOrderStatus(910L, OrderStatus.COMPLETED));
        assertThrows(BadRequestException.class,
                () -> orderService.updateOrderStatus(911L, OrderStatus.PENDING));
    }

    @Test
    void adminCancelPaidOrderRequiresReasonSetsPendingRefundAndConfirmRefundCompletesLifecycle() {
        OrderService wsOrderService = new OrderService(
                orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService,
                warrantyService, invoicePdfService, activityLogService, chatService, messagingTemplate
        );

        User customer = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        customer.setId(2L);
        User admin = new User("Super Admin", "admin@phonehub.vn", "hash", "0909", "HCM", Role.ROLE_SUPER_ADMIN);
        admin.setId(1L);

        Order paidOrder = new Order();
        paidOrder.setId(920L);
        paidOrder.setOrderCode("PH-20261227-0920");
        paidOrder.setUser(customer);
        paidOrder.setShippingName("Minh Anh");
        paidOrder.setStatus(OrderStatus.PENDING);
        paidOrder.setPaid(true);
        paidOrder.setTotalAmount(BigDecimal.valueOf(15_000_000L));

        when(orderRepository.findById(920L)).thenReturn(Optional.of(paidOrder));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(warrantyService.getByOrderId(920L)).thenReturn(List.of());
        when(userService.getEntityByEmail("admin@phonehub.vn")).thenReturn(admin);

        // Blank reason rejected for admin cancel
        assertThrows(BadRequestException.class,
                () -> wsOrderService.updateOrderStatus(920L, OrderStatus.CANCELLED, "admin@phonehub.vn", " "));

        // Valid reason cancels & queues PENDING_REFUND
        OrderDto cancelled = wsOrderService.updateOrderStatus(
                920L, OrderStatus.CANCELLED, "admin@phonehub.vn", "Hết hàng trong kho");
        assertEquals("CANCELLED", cancelled.getStatus());
        assertEquals("PENDING_REFUND", cancelled.getRefundStatus());
        assertEquals(BigDecimal.valueOf(15_000_000L), cancelled.getRefundAmount());
        assertEquals("Hết hàng trong kho", cancelled.getCancelReason());
        assertEquals("Super Admin", cancelled.getCancelledBy());
        verify(messagingTemplate).convertAndSend(eq("/topic/admin/orders"), (Object) argThat(obj ->
                obj instanceof AdminOrderEventDto e && "ORDER_CANCELLED".equals(e.eventType())
        ));
        verify(messagingTemplate).convertAndSend(eq("/topic/orders/user-2"), (Object) argThat(obj ->
                obj instanceof CustomerOrderNotificationDto n
                        && "ORDER_CANCELLED".equals(n.eventType())
                        && "PENDING_REFUND".equals(n.refundStatus())
        ));

        // Confirm refund transitions to REFUNDED, notifies customer, logs audit, broadcasts event
        OrderDto refunded = wsOrderService.confirmRefund(
                920L, new ConfirmRefundRequest("VCB-RF-12345", "Đã chuyển hoàn"), "admin@phonehub.vn");
        assertEquals("REFUNDED", refunded.getRefundStatus());
        assertEquals("VCB-RF-12345", refunded.getRefundTransactionCode());
        assertNotNull(refunded.getRefundedAt());
        verify(chatService, times(1)).sendRefundCompletedNotification(paidOrder);
        verify(activityLogService, times(1)).logCurrent(
                eq("CONFIRM_REFUND"), eq("ORDER"), eq("PH-20261227-0920"), anyString(), contains("VCB-RF-12345"));
        verify(messagingTemplate).convertAndSend(eq("/topic/admin/orders"), (Object) argThat(obj ->
                obj instanceof AdminOrderEventDto e && "ORDER_REFUNDED".equals(e.eventType())
        ));
        verify(messagingTemplate).convertAndSend(eq("/topic/orders/user-2"), (Object) argThat(obj ->
                obj instanceof CustomerOrderNotificationDto n
                        && "ORDER_REFUNDED".equals(n.eventType())
                        && "REFUNDED".equals(n.refundStatus())
        ));

        // Second confirm refund must fail
        assertThrows(BadRequestException.class,
                () -> wsOrderService.confirmRefund(920L, new ConfirmRefundRequest(), "admin@phonehub.vn"));
    }

    @Test
    void customerCancelRejectsShippingAndPaidPendingSetsPendingRefund() {
        OrderService wsOrderService = new OrderService(
                orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService,
                warrantyService, invoicePdfService, activityLogService, chatService, messagingTemplate
        );

        User customer = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        customer.setId(2L);

        Order shippingOrder = new Order();
        shippingOrder.setId(930L);
        shippingOrder.setOrderCode("PH-20261227-0930");
        shippingOrder.setUser(customer);
        shippingOrder.setStatus(OrderStatus.SHIPPING);

        Order paidPending = new Order();
        paidPending.setId(931L);
        paidPending.setOrderCode("PH-20261227-0931");
        paidPending.setUser(customer);
        paidPending.setShippingName("Minh Anh");
        paidPending.setStatus(OrderStatus.PENDING);
        paidPending.setPaid(true);
        paidPending.setTotalAmount(BigDecimal.valueOf(8_500_000L));

        when(userService.getEntityByEmail("user@phonehub.vn")).thenReturn(customer);
        when(orderRepository.findById(930L)).thenReturn(Optional.of(shippingOrder));
        when(orderRepository.findById(931L)).thenReturn(Optional.of(paidPending));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(warrantyService.getByOrderId(931L)).thenReturn(List.of());

        assertThrows(BadRequestException.class,
                () -> wsOrderService.cancelUserOrder("user@phonehub.vn", 930L, "Đổi ý"));

        OrderDto cancelled = wsOrderService.cancelUserOrder("user@phonehub.vn", 931L, "Đổi sang màu khác");
        assertEquals("CANCELLED", cancelled.getStatus());
        assertEquals("PENDING_REFUND", cancelled.getRefundStatus());
        assertEquals(BigDecimal.valueOf(8_500_000L), cancelled.getRefundAmount());
        assertEquals("Đổi sang màu khác", cancelled.getCancelReason());
        verify(chatService, times(1)).sendOrderStatusNotification(
                eq(paidPending), eq(OrderStatus.PENDING), eq(OrderStatus.CANCELLED), anyList());
        verify(messagingTemplate).convertAndSend(eq("/topic/admin/orders"), (Object) argThat(obj ->
                obj instanceof AdminOrderEventDto e && "ORDER_CANCELLED".equals(e.eventType())
        ));
    }

    @Test
    void createOrderWithDuplicateIdempotencyKeyReturnsExistingWithoutDeductingStock() {
        User customer = new User("Minh Anh", "user@phonehub.vn", "hash", "0912345678", "HCM", Role.ROLE_USER);
        customer.setId(2L);

        Order existing = new Order();
        existing.setId(940L);
        existing.setOrderCode("PH-20261227-0940");
        existing.setUser(customer);
        existing.setIdempotencyKey("idem-key-001");
        existing.setStatus(OrderStatus.PENDING);
        existing.setTotalAmount(BigDecimal.valueOf(25_000_000L));

        when(userService.getEntityByEmail("user@phonehub.vn")).thenReturn(customer);
        when(orderRepository.findByIdempotencyKey("idem-key-001")).thenReturn(Optional.of(existing));
        when(warrantyService.getByOrderId(940L)).thenReturn(List.of());

        CreateOrderRequest req = new CreateOrderRequest();
        req.setShippingName("Minh Anh");
        req.setShippingPhone("0912345678");
        req.setShippingAddress("Q1, HCM");
        req.setPaymentMethod(PaymentMethod.COD);
        OrderItemRequest item = new OrderItemRequest();
        item.setProductId(10L);
        item.setQuantity(1);
        req.setItems(List.of(item));

        OrderDto dto = orderService.createOrder("user@phonehub.vn", req, "idem-key-001");

        assertEquals(940L, dto.getId());
        assertEquals("PH-20261227-0940", dto.getOrderCode());
        verify(orderRepository, never()).save(any(Order.class));
        verify(productRepository, never()).findById(anyLong());
    }
}
