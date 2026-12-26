package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.*;
import com.phonehub.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminOperationsTest {

    @Mock private ProductRepository productRepository;
    @Mock private BranchStockRepository branchStockRepository;
    @Mock private ProductImageService productImageService;
    @Mock private PriceAlertService priceAlertService;
    @Mock private ActivityLogService activityLogService;
    @Mock private CannedResponseRepository cannedResponseRepository;
    @Mock private ChatMessageRepository chatMessageRepository;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private UserService userService;
    @Mock private UserRepository userRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private StockReservationRepository reservationRepository;
    @Mock private DeviceWarrantyRepository warrantyRepository;

    @Test
    void roleHelpersDistinguishSuperAdminStaffAndCustomer() {
        assertTrue(Role.ROLE_SUPER_ADMIN.isAdminPortal());
        assertTrue(Role.ROLE_SUPER_ADMIN.isSuperAdmin());

        assertTrue(Role.ROLE_ADMIN.isAdminPortal());
        assertTrue(Role.ROLE_ADMIN.isSuperAdmin());

        assertTrue(Role.ROLE_STAFF.isAdminPortal());
        assertFalse(Role.ROLE_STAFF.isSuperAdmin());

        assertFalse(Role.ROLE_USER.isAdminPortal());
        assertFalse(Role.ROLE_USER.isSuperAdmin());
    }

    @Test
    void bulkProductActionAppliesDiscountAndLogsAudit() {
        ProductService service = new ProductService(
                productRepository, productImageService, priceAlertService, activityLogService
        );

        Product p1 = new Product();
        p1.setId(1L);
        p1.setName("Củ sạc Anker 65W");
        p1.setCategory("CHARGER");
        p1.setPrice(BigDecimal.valueOf(1_000_000L));
        p1.setOriginalPrice(BigDecimal.valueOf(1_000_000L));
        p1.setStock(20);

        when(productRepository.findAllById(List.of(1L))).thenReturn(List.of(p1));

        BulkProductActionRequest req = new BulkProductActionRequest();
        req.setProductIds(List.of(1L));
        req.setAction("APPLY_DISCOUNT_PERCENT");
        req.setValue(20);

        Map<String, Object> result = service.bulkAction(req);

        assertEquals(1, result.get("affectedCount"));
        assertEquals(BigDecimal.valueOf(800_000L), p1.getPrice());
        assertEquals(20, p1.getDiscountPercent());
        verify(activityLogService, times(1)).logCurrent(eq("BULK_PRODUCT_ACTION"), eq("PRODUCT"), anyString(), anyString(), anyString());
    }

    @Test
    void inventoryUpdateSyncsVariantStocksAndLogsAudit() {
        InventoryService service = new InventoryService(productRepository, branchStockRepository, activityLogService);

        Product p = new Product();
        p.setId(10L);
        p.setName("iPhone 16 Pro Max");
        p.setBrand("Apple");
        p.setCategory("PHONE");
        p.setPrice(BigDecimal.valueOf(32_990_000L));
        p.setStock(15);

        ProductVariant v1 = new ProductVariant("Titan Đen", "#000", "256GB", p.getPrice(), p.getPrice(), 5);
        v1.setId(101L);
        ProductVariant v2 = new ProductVariant("Titan Trắng", "#fff", "512GB", p.getPrice(), p.getPrice(), 10);
        v2.setId(102L);
        p.addVariant(v1);
        p.addVariant(v2);

        when(productRepository.findById(10L)).thenReturn(Optional.of(p));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateInventoryRequest req = new UpdateInventoryRequest();
        UpdateInventoryRequest.VariantStockUpdate u1 = new UpdateInventoryRequest.VariantStockUpdate();
        u1.setVariantId(101L);
        u1.setStock(12);
        UpdateInventoryRequest.VariantStockUpdate u2 = new UpdateInventoryRequest.VariantStockUpdate();
        u2.setVariantId(102L);
        u2.setStock(8);
        req.setVariants(List.of(u1, u2));

        InventoryItemDto dto = service.updateProductInventory(10L, req);

        assertEquals(20, dto.stock());
        assertEquals(12, v1.getStock());
        assertEquals(8, v2.getStock());
        verify(activityLogService).logCurrent(eq("UPDATE_INVENTORY"), eq("INVENTORY"), eq("10"), anyString(), anyString());
    }

    @Test
    void cannedResponseNormalizesShortcutAndChatContextReturnsCustomerMetrics() {
        CannedResponseService cannedService = new CannedResponseService(cannedResponseRepository, activityLogService);
        when(cannedResponseRepository.findByShortcutIgnoreCase("/baohanh2")).thenReturn(Optional.empty());
        when(cannedResponseRepository.save(any(CannedResponse.class))).thenAnswer(inv -> {
            CannedResponse c = inv.getArgument(0);
            c.setId(7L);
            return c;
        });

        CannedResponseRequest crReq = new CannedResponseRequest();
        crReq.setTitle("Bảo hành mở rộng");
        crReq.setShortcut("BaoHanh2");
        crReq.setContent("Hỗ trợ bảo hành 1 đổi 1.");
        CannedResponse saved = cannedService.create(crReq);
        assertEquals("/baohanh2", saved.getShortcut());

        ChatService chatService = new ChatService(
                chatMessageRepository, messagingTemplate, userService,
                userRepository, orderRepository, reservationRepository, warrantyRepository
        );
        User customer = new User("Nguyễn Minh Anh", "user@phonehub.vn", "pw", "0912345678", "Q1 HCM", Role.ROLE_USER);
        customer.setId(2L);
        customer.setLoyaltyPoints(320);
        customer.setTotalSpent(BigDecimal.valueOf(32_990_000L));
        customer.setMembershipTier(MembershipTier.GOLD);

        Order o = new Order();
        o.setId(50L);
        o.setOrderCode("PH-20261227-0050");
        o.setStatus(OrderStatus.COMPLETED);
        o.setTotalAmount(BigDecimal.valueOf(32_990_000L));
        OrderItem item = new OrderItem();
        item.setProductName("iPhone 16 Pro Max");
        item.setQuantity(1);
        o.addItem(item);

        when(userRepository.findById(2L)).thenReturn(Optional.of(customer));
        when(orderRepository.findByUserIdOrderByCreatedAtDesc(2L)).thenReturn(List.of(o));
        when(reservationRepository.findByUserIdOrderByCreatedAtDesc(2L)).thenReturn(List.of());
        when(warrantyRepository.findByUserIdOrderByActivatedAtDesc(2L)).thenReturn(List.of());

        CustomerChatContextDto ctx = chatService.getCustomerContext("user-2");
        assertEquals("Nguyễn Minh Anh", ctx.fullName());
        assertEquals("Vàng", ctx.membershipTierName());
        assertEquals(1, ctx.totalOrders());
        assertEquals(1, ctx.completedOrders());
        assertEquals("PH-20261227-0050", ctx.recentOrders().get(0).orderCode());
    }
}
