package com.phonehub.service;

import com.phonehub.dto.ChatMessageDto;
import com.phonehub.dto.ChatSendRequest;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.*;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WarrantyChatClickCollectTest {

    @Mock private DeviceWarrantyRepository warrantyRepository;
    @Mock private ChatMessageRepository chatMessageRepository;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private UserService userService;
    @Mock private BranchRepository branchRepository;
    @Mock private BranchStockRepository branchStockRepository;
    @Mock private StockReservationRepository reservationRepository;
    @Mock private ProductRepository productRepository;

    @Test
    void warrantyActivationGeneratesValid15DigitLuhnImeiForPhonesOnly() {
        WarrantyService warrantyService = new WarrantyService(warrantyRepository, userService);

        User u = new User();
        u.setId(2L);
        Order order = new Order();
        order.setId(10L);
        order.setOrderCode("PH-20261227-9999");
        order.setUser(u);
        order.setShippingName("Minh Anh");
        order.setShippingPhone("0912345678");

        OrderItem phone = new OrderItem();
        phone.setProductId(1L);
        phone.setItemType("PHONE");
        phone.setProductName("iPhone 16 Pro Max");
        phone.setQuantity(2);
        order.addItem(phone);

        OrderItem acc = new OrderItem();
        acc.setProductId(5L);
        acc.setItemType("ACCESSORY");
        acc.setProductName("Ốp lưng");
        acc.setQuantity(1);
        order.addItem(acc);

        when(warrantyRepository.existsByOrderId(10L)).thenReturn(false);
        when(warrantyRepository.existsByImei(anyString())).thenReturn(false);
        when(warrantyRepository.save(any(DeviceWarranty.class))).thenAnswer(inv -> inv.getArgument(0));

        List<DeviceWarranty> created = warrantyService.activateWarrantyForOrder(order);

        assertEquals(2, created.size()); // 2 phones, 0 accessories
        for (DeviceWarranty w : created) {
            assertEquals(15, w.getImei().length());
            assertTrue(isValidLuhn(w.getImei()), "IMEI should pass Luhn check: " + w.getImei());
            assertEquals(DeviceWarranty.WarrantyStatus.ACTIVE, w.getStatus());
            assertTrue(w.getExpiresAt().isAfter(w.getActivatedAt().plusMonths(11)));
        }
    }

    @Test
    void warrantyActivationSkipsStandaloneAccessoriesEvenWhenLegacyItemTypeIsPhone() {
        WarrantyService warrantyService = new WarrantyService(warrantyRepository, userService, productRepository);

        User u = new User();
        u.setId(2L);
        Order order = new Order();
        order.setId(25L);
        order.setOrderCode("PH-20261227-3728");
        order.setUser(u);
        order.setShippingName("Minh Anh");
        order.setShippingPhone("0912345678");

        OrderItem phoneItem = new OrderItem();
        phoneItem.setProductId(1L);
        phoneItem.setItemType("PHONE");
        phoneItem.setProductName("Samsung Galaxy S24 Ultra");
        phoneItem.setQuantity(1);
        order.addItem(phoneItem);

        OrderItem newStandaloneAcc = new OrderItem();
        newStandaloneAcc.setProductId(2L);
        newStandaloneAcc.setItemType("PRODUCT_ACCESSORY");
        newStandaloneAcc.setProductName("Củ sạc Anker 65W");
        newStandaloneAcc.setQuantity(3);
        order.addItem(newStandaloneAcc);

        OrderItem legacyStandaloneAcc = new OrderItem();
        legacyStandaloneAcc.setProductId(3L);
        legacyStandaloneAcc.setItemType("PHONE");
        legacyStandaloneAcc.setProductName("Cáp sạc Baseus 100W");
        legacyStandaloneAcc.setQuantity(5);
        order.addItem(legacyStandaloneAcc);

        Product phoneEntity = new Product();
        phoneEntity.setId(1L);
        phoneEntity.setCategory("PHONE");

        Product cableEntity = new Product();
        cableEntity.setId(3L);
        cableEntity.setCategory("CABLE");

        when(warrantyRepository.existsByOrderId(25L)).thenReturn(false);
        when(productRepository.findById(1L)).thenReturn(Optional.of(phoneEntity));
        when(productRepository.findById(3L)).thenReturn(Optional.of(cableEntity));
        when(warrantyRepository.existsByImei(anyString())).thenReturn(false);
        when(warrantyRepository.save(any(DeviceWarranty.class))).thenAnswer(inv -> inv.getArgument(0));

        List<DeviceWarranty> created = warrantyService.activateWarrantyForOrder(order);

        assertEquals(1, created.size());
        assertEquals("Samsung Galaxy S24 Ultra", created.get(0).getProductName());
        assertEquals(15, created.get(0).getImei().length());
        assertTrue(isValidLuhn(created.get(0).getImei()));
    }

    @Test
    void chatEnforcesRoomAccessAndTracksCustomerAndAdminUnreadFlags() {
        ChatService chatService = new ChatService(chatMessageRepository, messagingTemplate, userService);

        User customer = new User();
        customer.setId(2L);
        customer.setRole(Role.ROLE_USER);

        User admin = new User();
        admin.setId(1L);
        admin.setRole(Role.ROLE_ADMIN);

        when(userService.getEntityByEmail("user@phonehub.vn")).thenReturn(customer);
        when(userService.getEntityByEmail("admin@phonehub.vn")).thenReturn(admin);

        assertDoesNotThrow(() -> chatService.assertCanAccessRoom("user@phonehub.vn", "user-2"));
        assertThrows(BadRequestException.class, () -> chatService.assertCanAccessRoom("user@phonehub.vn", "user-99"));
        assertDoesNotThrow(() -> chatService.assertCanAccessRoom("admin@phonehub.vn", "user-99"));

        when(chatMessageRepository.save(any(ChatMessage.class))).thenAnswer(inv -> {
            ChatMessage m = inv.getArgument(0);
            m.setId(101L);
            return m;
        });

        ChatSendRequest adminReply = new ChatSendRequest();
        adminReply.setRoomId("user-2");
        adminReply.setSenderRole("ADMIN");
        adminReply.setSenderName("Admin");
        adminReply.setContent("Chào bạn, máy còn sẵn hàng nhé!");

        ChatMessageDto dto = chatService.sendMessage(adminReply);
        assertTrue(dto.readByAdmin());
        assertFalse(dto.readByCustomer()); // Triggers customer red dot!
        verify(messagingTemplate).convertAndSend(eq("/topic/chat/user-2"), any(ChatMessageDto.class));
        verify(messagingTemplate).convertAndSend(eq("/topic/admin/chats"), any(ChatMessageDto.class));
    }

    @Test
    void clickCollectScheduledJobExpiresOverdueReservationAndRestoresBranchStock() {
        ClickCollectService service = new ClickCollectService(
                branchRepository, branchStockRepository, reservationRepository, productRepository, userService
        );

        Branch branch = new Branch("Q1", "HCM", "128 Nguyen Hue", "028", "8-22");
        branch.setId(1L);
        Product product = new Product();
        product.setId(10L);
        BranchStock stock = new BranchStock(branch, product, 3);

        StockReservation overdue = new StockReservation();
        overdue.setId(77L);
        overdue.setBranch(branch);
        overdue.setProduct(product);
        overdue.setQuantity(2);
        overdue.setStatus(StockReservation.ReservationStatus.ACTIVE);
        overdue.setExpiresAt(LocalDateTime.now().minusHours(1));

        when(reservationRepository.findByStatusAndExpiresAtBefore(eq(StockReservation.ReservationStatus.ACTIVE), any()))
                .thenReturn(List.of(overdue));
        when(branchStockRepository.findByBranchIdAndProductId(1L, 10L)).thenReturn(Optional.of(stock));

        service.expireOverdueReservations();

        assertEquals(StockReservation.ReservationStatus.EXPIRED, overdue.getStatus());
        assertEquals(5, stock.getQuantity()); // 3 + 2 restored
    }

    @Test
    void invoicePdfServiceGeneratesValidPdfBytesWithImeiAndVat() {
        InvoicePdfService pdfService = new InvoicePdfService(warrantyRepository);

        User u = new User("Nguyen Minh Anh", "user@phonehub.vn", "pw", "0912345678", "HCM", Role.ROLE_USER);
        Order order = new Order();
        order.setId(1L);
        order.setOrderCode("PH-20261227-0001");
        order.setUser(u);
        order.setShippingName("Nguyen Minh Anh");
        order.setShippingPhone("0912345678");
        order.setShippingAddress("128 Nguyen Hue, Q1");
        order.setSubtotal(BigDecimal.valueOf(32_990_000L));
        order.setShippingFee(BigDecimal.ZERO);
        order.setTotalAmount(BigDecimal.valueOf(32_990_000L));
        order.setPaymentMethod(PaymentMethod.VNPAY_MOCK);
        order.setPaid(true);
        order.setStatus(OrderStatus.COMPLETED);
        order.setCreatedAt(LocalDateTime.now());

        OrderItem item = new OrderItem();
        item.setProductId(1L);
        item.setProductName("iPhone 16 Pro Max");
        item.setColor("Titan Sa Mac");
        item.setStorage("256GB");
        item.setQuantity(1);
        item.setUnitPrice(BigDecimal.valueOf(32_990_000L));
        item.setLineTotal(BigDecimal.valueOf(32_990_000L));
        order.addItem(item);

        DeviceWarranty w = new DeviceWarranty();
        w.setProductName("iPhone 16 Pro Max");
        w.setImei("351234567890123");
        w.setActivatedAt(LocalDateTime.now());
        w.setExpiresAt(LocalDateTime.now().plusMonths(12));

        when(warrantyRepository.findByOrderIdOrderByIdAsc(1L)).thenReturn(List.of(w));

        byte[] pdf = pdfService.generateInvoicePdf(order);
        assertNotNull(pdf);
        assertTrue(pdf.length > 500);
        assertEquals("%PDF-", new String(pdf, 0, 5));
    }

    private boolean isValidLuhn(String digits) {
        int sum = 0;
        for (int i = 0; i < digits.length(); i++) {
            int d = digits.charAt(i) - '0';
            if (i % 2 == 1) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
        }
        return sum % 10 == 0;
    }
}
