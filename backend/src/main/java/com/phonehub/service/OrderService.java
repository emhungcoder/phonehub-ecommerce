package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;

@Service
public class OrderService {

    private static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(5_000_000L);
    private static final BigDecimal STANDARD_SHIPPING_FEE = BigDecimal.valueOf(30_000L);
    private static final BigDecimal VND_PER_POINT = BigDecimal.valueOf(1_000L);
    private static final BigDecimal SPENT_PER_EARNED_POINT = BigDecimal.valueOf(100_000L);

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final AccessoryRepository accessoryRepository;
    private final VoucherRepository voucherRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final VoucherService voucherService;
    private final AccessoryService accessoryService;
    private final WarrantyService warrantyService;
    private final InvoicePdfService invoicePdfService;
    private final ActivityLogService activityLogService;
    private final ChatService chatService;
    private final Random random = new Random();

    public OrderService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            AccessoryRepository accessoryRepository,
            VoucherRepository voucherRepository,
            UserRepository userRepository,
            UserService userService,
            VoucherService voucherService,
            AccessoryService accessoryService,
            WarrantyService warrantyService,
            InvoicePdfService invoicePdfService
    ) {
        this(orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService, warrantyService, invoicePdfService, null, null);
    }

    @Autowired
    public OrderService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            AccessoryRepository accessoryRepository,
            VoucherRepository voucherRepository,
            UserRepository userRepository,
            UserService userService,
            VoucherService voucherService,
            AccessoryService accessoryService,
            WarrantyService warrantyService,
            InvoicePdfService invoicePdfService,
            ActivityLogService activityLogService,
            ChatService chatService
    ) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.accessoryRepository = accessoryRepository;
        this.voucherRepository = voucherRepository;
        this.userRepository = userRepository;
        this.userService = userService;
        this.voucherService = voucherService;
        this.accessoryService = accessoryService;
        this.warrantyService = warrantyService;
        this.invoicePdfService = invoicePdfService;
        this.activityLogService = activityLogService;
        this.chatService = chatService;
    }

    @Transactional
    public OrderDto createOrder(String userEmail, CreateOrderRequest request) {
        User user = userService.getEntityByEmail(userEmail);

        Order order = new Order();
        order.setOrderCode(generateOrderCode());
        order.setUser(user);
        order.setShippingName(request.getShippingName().trim());
        order.setShippingPhone(request.getShippingPhone().trim());
        order.setShippingAddress(request.getShippingAddress().trim());
        order.setNote(request.getNote() != null ? request.getNote().trim() : null);
        order.setPaymentMethod(request.getPaymentMethod());
        order.setStatus(OrderStatus.PENDING);

        if (request.getPaymentMethod() == PaymentMethod.VNPAY_MOCK
                || request.getPaymentMethod() == PaymentMethod.BANK_TRANSFER) {
            order.setPaid(true);
            String txCode = (request.getPaymentTransactionCode() != null && !request.getPaymentTransactionCode().isBlank())
                    ? request.getPaymentTransactionCode().trim()
                    : "VNP" + System.currentTimeMillis();
            order.setPaymentTransactionCode(txCode);
        } else {
            order.setPaid(false);
        }

        BigDecimal subtotal = BigDecimal.ZERO;

        // 1. Process Phones (protected by @Version Optimistic Locking against overselling)
        for (OrderItemRequest itemReq : request.getItems()) {
            Product product = productRepository.findById(itemReq.getProductId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm ID: " + itemReq.getProductId()));

            if (!product.isActive()) {
                throw new BadRequestException("Sản phẩm \"" + product.getName() + "\" hiện đã ngừng kinh doanh");
            }

            BigDecimal unitPrice = product.getPrice();
            String selectedColor = itemReq.getColor();
            String selectedStorage = itemReq.getStorage() != null ? itemReq.getStorage() : product.getStorage();

            ProductVariant matchedVariant = findMatchingVariant(product, selectedColor, selectedStorage);
            if (matchedVariant != null) {
                if (matchedVariant.getStock() < itemReq.getQuantity()) {
                    throw new BadRequestException("Phiên bản " + product.getName() + " (" + matchedVariant.getColor()
                            + " - " + matchedVariant.getStorage() + ") chỉ còn " + matchedVariant.getStock() + " sản phẩm");
                }
                unitPrice = matchedVariant.getPrice();
                matchedVariant.setStock(matchedVariant.getStock() - itemReq.getQuantity());
                selectedColor = matchedVariant.getColor();
                selectedStorage = matchedVariant.getStorage();
            } else {
                if (product.getStock() < itemReq.getQuantity()) {
                    throw new BadRequestException("Sản phẩm \"" + product.getName()
                            + "\" chỉ còn " + product.getStock() + " sản phẩm trong kho");
                }
            }

            product.setStock(Math.max(0, product.getStock() - itemReq.getQuantity()));
            product.setSoldCount(product.getSoldCount() + itemReq.getQuantity());
            productRepository.save(product);

            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(itemReq.getQuantity()));
            subtotal = subtotal.add(lineTotal);

            OrderItem orderItem = new OrderItem();
            orderItem.setProductId(product.getId());
            orderItem.setItemType("PHONE");
            orderItem.setProductName(product.getName());
            orderItem.setProductThumbnail(product.getThumbnail());
            orderItem.setColor(selectedColor);
            orderItem.setStorage(selectedStorage);
            orderItem.setUnitPrice(unitPrice);
            orderItem.setQuantity(itemReq.getQuantity());
            orderItem.setLineTotal(lineTotal);
            order.addItem(orderItem);
        }

        // 2. Process Combo Accessories (15% discount computed on Backend!)
        BigDecimal comboDiscount = BigDecimal.ZERO;
        if (request.getAccessoryIds() != null && !request.getAccessoryIds().isEmpty()) {
            List<Long> uniqueAccIds = request.getAccessoryIds().stream().distinct().toList();
            for (Long accId : uniqueAccIds) {
                Accessory acc = accessoryRepository.findById(accId)
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phụ kiện ID: " + accId));
                if (!acc.isActive() || acc.getStock() < 1) {
                    throw new BadRequestException("Phụ kiện \"" + acc.getName() + "\" hiện đã hết hàng");
                }
                acc.setStock(acc.getStock() - 1);
                accessoryRepository.save(acc);

                BigDecimal comboPrice = accessoryService.calculateComboPrice(acc.getPrice());
                BigDecimal savings = acc.getPrice().subtract(comboPrice);
                comboDiscount = comboDiscount.add(savings);
                subtotal = subtotal.add(comboPrice);

                OrderItem accItem = new OrderItem();
                accItem.setProductId(acc.getId());
                accItem.setItemType("ACCESSORY");
                accItem.setProductName(acc.getName() + " (Combo -15%)");
                accItem.setColor(acc.getCategory());
                accItem.setStorage("Combo -15%");
                accItem.setUnitPrice(comboPrice);
                accItem.setQuantity(1);
                accItem.setLineTotal(comboPrice);
                order.addItem(accItem);
            }
        }
        order.setComboDiscount(comboDiscount);

        // 3. Apply Voucher if provided
        BigDecimal voucherDiscount = BigDecimal.ZERO;
        if (request.getVoucherCode() != null && !request.getVoucherCode().isBlank()) {
            Voucher voucher = voucherService.findAndValidateOrThrow(request.getVoucherCode(), subtotal, user);
            voucherDiscount = voucherService.computeDiscount(voucher, subtotal);
            voucher.setUsedCount(voucher.getUsedCount() + 1);
            voucherRepository.save(voucher);
            order.setVoucherCode(voucher.getCode());
            order.setVoucherDiscount(voucherDiscount);
        }

        // 4. Apply Loyalty Points if requested (1 point = 1,000 VND)
        int pointsToUse = request.getPointsToUse() != null ? Math.max(0, request.getPointsToUse()) : 0;
        BigDecimal pointsDiscount = BigDecimal.ZERO;
        if (pointsToUse > 0) {
            int availablePoints = user.getLoyaltyPoints() != null ? user.getLoyaltyPoints() : 0;
            if (pointsToUse > availablePoints) {
                throw new BadRequestException("Bạn chỉ có " + availablePoints + " điểm thành viên khả dụng");
            }
            BigDecimal remainingAfterVoucher = subtotal.subtract(voucherDiscount).max(BigDecimal.ZERO);
            BigDecimal maxPointsAllowed = remainingAfterVoucher.divide(VND_PER_POINT, 0, RoundingMode.FLOOR);
            int actualPointsUsed = Math.min(pointsToUse, maxPointsAllowed.intValue());

            if (actualPointsUsed > 0) {
                pointsDiscount = VND_PER_POINT.multiply(BigDecimal.valueOf(actualPointsUsed));
                user.setLoyaltyPoints(availablePoints - actualPointsUsed);
                userRepository.save(user);
                order.setPointsUsed(actualPointsUsed);
                order.setPointsDiscount(pointsDiscount);
            }
        }

        BigDecimal shippingFee = subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0
                ? BigDecimal.ZERO
                : STANDARD_SHIPPING_FEE;

        BigDecimal finalTotal = subtotal
                .subtract(voucherDiscount)
                .subtract(pointsDiscount)
                .max(BigDecimal.ZERO)
                .add(shippingFee);

        order.setSubtotal(subtotal);
        order.setShippingFee(shippingFee);
        order.setTotalAmount(finalTotal);

        Order saved = orderRepository.save(order);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getUserOrders(String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        return orderRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDto getUserOrderById(String userEmail, Long orderId) {
        Order order = getAuthorizedOrder(userEmail, orderId);
        return toDto(order);
    }

    @Transactional(readOnly = true)
    public byte[] exportOrderInvoicePdf(String userEmail, Long orderId) {
        Order order = getAuthorizedOrder(userEmail, orderId);
        return invoicePdfService.generateInvoicePdf(order);
    }

    @Transactional
    public OrderDto cancelUserOrder(String userEmail, Long orderId) {
        User user = userService.getEntityByEmail(userEmail);
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        if (!order.getUser().getId().equals(user.getId())) {
            throw new BadRequestException("Bạn không có quyền hủy đơn hàng này");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Chỉ có thể hủy đơn hàng khi đang ở trạng thái Chờ xác nhận");
        }

        order.setStatus(OrderStatus.CANCELLED);
        order.setCancelledAt(LocalDateTime.now());
        refundOrderResources(order);
        return toDto(orderRepository.save(order));
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderDto> getAllOrders(OrderStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50));
        Page<Order> orderPage = (status != null)
                ? orderRepository.findByStatusOrderByCreatedAtDesc(status, pageable)
                : orderRepository.findAllByOrderByCreatedAtDesc(pageable);

        List<OrderDto> content = orderPage.getContent().stream().map(this::toDto).toList();
        return new PageResponse<>(
                content,
                orderPage.getNumber(),
                orderPage.getSize(),
                orderPage.getTotalElements(),
                orderPage.getTotalPages(),
                orderPage.isLast()
        );
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, OrderStatus newStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với ID: " + orderId));

        OrderStatus oldStatus = order.getStatus();
        if (oldStatus == newStatus) {
            return toDto(order);
        }
        if (oldStatus == OrderStatus.CANCELLED) {
            throw new BadRequestException("Không thể thay đổi trạng thái của đơn hàng đã hủy");
        }

        if (newStatus == OrderStatus.SHIPPING) {
            order.setShippedAt(LocalDateTime.now());
        } else if (newStatus == OrderStatus.CANCELLED) {
            order.setCancelledAt(LocalDateTime.now());
            refundOrderResources(order);
        } else if (newStatus == OrderStatus.COMPLETED) {
            order.setPaid(true);
            if (order.getShippedAt() == null) {
                order.setShippedAt(LocalDateTime.now());
            }
            order.setCompletedAt(LocalDateTime.now());

            // 1. Award Loyalty Points & upgrade membership tier (SILVER -> GOLD -> DIAMOND)
            if (order.getPointsEarned() == null || order.getPointsEarned() == 0) {
                int earned = order.getTotalAmount()
                        .divide(SPENT_PER_EARNED_POINT, 0, RoundingMode.FLOOR)
                        .intValue();
                User user = order.getUser();
                user.setLoyaltyPoints((user.getLoyaltyPoints() != null ? user.getLoyaltyPoints() : 0) + earned);
                BigDecimal nextSpent = (user.getTotalSpent() != null ? user.getTotalSpent() : BigDecimal.ZERO)
                        .add(order.getTotalAmount());
                user.setTotalSpent(nextSpent);
                user.setMembershipTier(MembershipTier.resolveFromSpent(nextSpent));
                userRepository.save(user);
                order.setPointsEarned(earned);
            }

            // 2. Auto-assign IMEI & activate 12-month electronic warranty
            List<DeviceWarranty> activatedWarranties = warrantyService.activateWarrantyForOrder(order);
            order.setStatus(newStatus);
            Order saved = orderRepository.save(order);
            logOrderStatusChange(saved, oldStatus, newStatus);
            notifyCustomerOrderStatus(saved, oldStatus, newStatus, activatedWarranties);
            return toDto(saved);
        }

        order.setStatus(newStatus);
        Order saved = orderRepository.save(order);
        logOrderStatusChange(saved, oldStatus, newStatus);
        notifyCustomerOrderStatus(saved, oldStatus, newStatus, List.of());
        return toDto(saved);
    }

    private void logOrderStatusChange(Order saved, OrderStatus oldStatus, OrderStatus newStatus) {
        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "UPDATE_ORDER_STATUS",
                    "ORDER",
                    saved.getOrderCode(),
                    "Đổi trạng thái đơn " + saved.getOrderCode() + ": " + oldStatus + " -> " + newStatus,
                    "Khách hàng: " + saved.getShippingName() + " | Tổng tiền: " + saved.getTotalAmount()
            );
        }
    }

    private void notifyCustomerOrderStatus(
            Order saved,
            OrderStatus oldStatus,
            OrderStatus newStatus,
            List<DeviceWarranty> warranties
    ) {
        if (chatService != null) {
            try {
                chatService.sendOrderStatusNotification(saved, oldStatus, newStatus, warranties);
            } catch (Exception ignored) {
                // Never rollback order status update if chat broadcast fails
            }
        }
    }

    @Transactional
    public Map<String, Object> bulkUpdateOrderStatus(BulkOrderStatusRequest req) {
        int updated = 0;
        int skipped = 0;
        List<String> updatedCodes = new ArrayList<>();
        for (Long id : req.getOrderIds()) {
            Order order = orderRepository.findById(id).orElse(null);
            if (order == null || order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == req.getStatus()) {
                skipped++;
                continue;
            }
            updateOrderStatus(id, req.getStatus());
            updated++;
            updatedCodes.add(order.getOrderCode());
        }
        if (activityLogService != null && updated > 0) {
            activityLogService.logCurrent(
                    "BULK_ORDER_STATUS",
                    "ORDER",
                    "BULK(" + updated + ")",
                    "Cập nhật hàng loạt " + updated + " đơn hàng sang " + req.getStatus(),
                    "Mã đơn: " + String.join(", ", updatedCodes)
            );
        }
        return Map.of(
                "updatedCount", updated,
                "skippedCount", skipped,
                "message", "Đã cập nhật " + updated + " đơn hàng" + (skipped > 0 ? " (bỏ qua " + skipped + " đơn không hợp lệ)" : "")
        );
    }

    /**
     * Hoàn kho sản phẩm/phụ kiện + hoàn điểm thành viên + hoàn lượt voucher trong cùng @Transactional.
     */
    private void refundOrderResources(Order order) {
        for (OrderItem item : order.getItems()) {
            if ("ACCESSORY".equalsIgnoreCase(item.getItemType())) {
                accessoryRepository.findById(item.getProductId()).ifPresent(acc -> {
                    acc.setStock(acc.getStock() + item.getQuantity());
                    accessoryRepository.save(acc);
                });
            } else {
                productRepository.findById(item.getProductId()).ifPresent(product -> {
                    product.setStock(product.getStock() + item.getQuantity());
                    product.setSoldCount(Math.max(0, product.getSoldCount() - item.getQuantity()));
                    ProductVariant variant = findMatchingVariant(product, item.getColor(), item.getStorage());
                    if (variant != null) {
                        variant.setStock(variant.getStock() + item.getQuantity());
                    }
                    productRepository.save(product);
                });
            }
        }

        // Refund loyalty points used
        if (order.getPointsUsed() != null && order.getPointsUsed() > 0) {
            User user = order.getUser();
            user.setLoyaltyPoints((user.getLoyaltyPoints() != null ? user.getLoyaltyPoints() : 0) + order.getPointsUsed());
            userRepository.save(user);
        }

        // Refund voucher usage count
        if (order.getVoucherCode() != null && !order.getVoucherCode().isBlank()) {
            voucherRepository.findByCodeIgnoreCase(order.getVoucherCode()).ifPresent(v -> {
                v.setUsedCount(Math.max(0, v.getUsedCount() - 1));
                voucherRepository.save(v);
            });
        }
    }

    private Order getAuthorizedOrder(String userEmail, Long orderId) {
        User user = userService.getEntityByEmail(userEmail);
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        if (!order.getUser().getId().equals(user.getId()) && !user.getRole().isAdminPortal()) {
            throw new BadRequestException("Bạn không có quyền truy cập đơn hàng này");
        }
        return order;
    }

    private ProductVariant findMatchingVariant(Product product, String color, String storage) {
        if (product.getVariants() == null || product.getVariants().isEmpty()) {
            return null;
        }
        return product.getVariants().stream()
                .filter(v -> (color == null || v.getColor().equalsIgnoreCase(color))
                        && (storage == null || v.getStorage().equalsIgnoreCase(storage)))
                .findFirst()
                .orElse(null);
    }

    private String generateOrderCode() {
        String datePart = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        int randPart = 1000 + random.nextInt(9000);
        return "PH-" + datePart + "-" + randPart;
    }

    public OrderDto toDto(Order order) {
        OrderDto dto = new OrderDto();
        dto.setId(order.getId());
        dto.setOrderCode(order.getOrderCode());
        dto.setUserId(order.getUser().getId());
        dto.setCustomerEmail(order.getUser().getEmail());
        dto.setShippingName(order.getShippingName());
        dto.setShippingPhone(order.getShippingPhone());
        dto.setShippingAddress(order.getShippingAddress());
        dto.setNote(order.getNote());
        dto.setPaymentMethod(order.getPaymentMethod().name());
        dto.setPaid(order.isPaid());
        dto.setPaymentTransactionCode(order.getPaymentTransactionCode());
        dto.setStatus(order.getStatus().name());
        dto.setSubtotal(order.getSubtotal());
        dto.setShippingFee(order.getShippingFee());
        dto.setVoucherCode(order.getVoucherCode());
        dto.setVoucherDiscount(order.getVoucherDiscount());
        dto.setPointsUsed(order.getPointsUsed());
        dto.setPointsDiscount(order.getPointsDiscount());
        dto.setPointsEarned(order.getPointsEarned());
        dto.setComboDiscount(order.getComboDiscount());
        dto.setTotalAmount(order.getTotalAmount());
        dto.setCreatedAt(order.getCreatedAt());
        dto.setShippedAt(order.getShippedAt());
        dto.setCompletedAt(order.getCompletedAt());
        dto.setCancelledAt(order.getCancelledAt());
        dto.setUpdatedAt(order.getUpdatedAt());

        List<OrderItemDto> itemDtos = order.getItems().stream().map(item -> {
            OrderItemDto iDto = new OrderItemDto();
            iDto.setId(item.getId());
            iDto.setProductId(item.getProductId());
            iDto.setItemType(item.getItemType());
            iDto.setProductName(item.getProductName());
            iDto.setProductThumbnail(item.getProductThumbnail());
            iDto.setColor(item.getColor());
            iDto.setStorage(item.getStorage());
            iDto.setUnitPrice(item.getUnitPrice());
            iDto.setQuantity(item.getQuantity());
            iDto.setLineTotal(item.getLineTotal());
            return iDto;
        }).toList();
        dto.setItems(itemDtos);
        dto.setWarranties(warrantyService.getByOrderId(order.getId()));
        return dto;
    }
}
