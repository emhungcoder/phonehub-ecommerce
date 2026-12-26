package com.phonehub.service;

import com.phonehub.dto.CreateOrderRequest;
import com.phonehub.dto.OrderDto;
import com.phonehub.dto.OrderItemRequest;
import com.phonehub.entity.*;
import com.phonehub.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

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
}
