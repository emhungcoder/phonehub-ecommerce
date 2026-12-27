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
import org.springframework.messaging.simp.SimpMessagingTemplate;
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
    private final SimpMessagingTemplate messagingTemplate;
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
                userRepository, userService, voucherService, accessoryService, warrantyService, invoicePdfService, null, null, null);
    }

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
        this(orderRepository, productRepository, accessoryRepository, voucherRepository,
                userRepository, userService, voucherService, accessoryService, warrantyService, invoicePdfService, activityLogService, chatService, null);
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
            ChatService chatService,
            SimpMessagingTemplate messagingTemplate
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
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public OrderDto createOrder(String userEmail, CreateOrderRequest request) {
        return createOrder(userEmail, request, null);
    }

    @Transactional
    public OrderDto createOrder(String userEmail, CreateOrderRequest request, String idempotencyKey) {
        User user = userService.getEntityByEmail(userEmail);

        String cleanIdempotencyKey = null;
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            cleanIdempotencyKey = idempotencyKey.trim();
            if (cleanIdempotencyKey.length() > 100) {
                cleanIdempotencyKey = cleanIdempotencyKey.substring(0, 100);
            }
            java.util.Optional<Order> existingOpt = orderRepository.findByIdempotencyKey(cleanIdempotencyKey);
            if (existingOpt.isPresent()) {
                Order existing = existingOpt.get();
                if (!existing.getUser().getId().equals(user.getId())) {
                    throw new BadRequestException("Idempotency-Key không hợp lệ");
                }
                return toDto(existing);
            }
        }

        Order order = new Order();
        order.setOrderCode(generateOrderCode());
        order.setIdempotencyKey(cleanIdempotencyKey);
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
            boolean isPhoneProduct = product.getCategory() == null || "PHONE".equalsIgnoreCase(product.getCategory());
            orderItem.setItemType(isPhoneProduct ? "PHONE" : "PRODUCT_ACCESSORY");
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
        broadcastOrderEvent("NEW_ORDER", saved, saved.getShippingName());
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
        return cancelUserOrder(userEmail, orderId, "Khách hàng yêu cầu hủy");
    }

    @Transactional
    public OrderDto cancelUserOrder(String userEmail, Long orderId, String reason) {
        User user = userService.getEntityByEmail(userEmail);
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        if (!order.getUser().getId().equals(user.getId())) {
            throw new BadRequestException("Bạn không có quyền hủy đơn hàng này");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Chỉ có thể hủy đơn hàng đang ở trạng thái Chờ xác nhận. Nếu đơn đang giao, vui lòng liên hệ hỗ trợ.");
        }
        String cleanReason = reason != null ? reason.trim() : "";
        if (cleanReason.length() < 3) {
            throw new BadRequestException("Vui lòng nhập lý do hủy đơn (tối thiểu 3 ký tự)");
        }
        if (cleanReason.length() > 300) {
            cleanReason = cleanReason.substring(0, 300);
        }

        OrderStatus oldStatus = order.getStatus();
        order.setStatus(OrderStatus.CANCELLED);
        order.setCancelledAt(LocalDateTime.now());
        order.setCancelReason(cleanReason);
        order.setCancelledBy("Khách hàng (" + user.getFullName() + ")");
        if (order.isPaid()) {
            order.setRefundStatus(RefundStatus.PENDING_REFUND);
            order.setRefundAmount(order.getTotalAmount());
        }
        refundOrderResources(order);
        Order saved = orderRepository.save(order);
        notifyCustomerOrderStatus(saved, oldStatus, OrderStatus.CANCELLED, List.of());
        broadcastOrderEvent("ORDER_CANCELLED", saved, user.getFullName());
        String cancelMsg = saved.getRefundStatus() == RefundStatus.PENDING_REFUND
                ? "Yêu cầu hoàn tiền " + formatVndAmount(saved.getRefundAmount()) + " đã được chuyển xử lý."
                : "Điểm thưởng và voucher (nếu có) đã được hoàn lại tự động.";
        broadcastCustomerOrderNotification(
                "ORDER_CANCELLED",
                saved,
                "Đã hủy đơn #" + saved.getOrderCode(),
                cancelMsg
        );
        return toDto(saved);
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

    @Transactional(readOnly = true)
    public Map<String, Long> getPendingOrderSummary() {
        long pendingCount = orderRepository.countByStatus(OrderStatus.PENDING);
        long unassignedPendingCount = orderRepository.countByStatusAndAssignedToEmailIsNull(OrderStatus.PENDING);
        long pendingRefundCount = orderRepository.countByRefundStatus(RefundStatus.PENDING_REFUND);
        return Map.of(
                "pendingCount", pendingCount,
                "unassignedPendingCount", unassignedPendingCount,
                "pendingRefundCount", pendingRefundCount
        );
    }

    @Transactional
    public OrderDto claimOrder(Long orderId, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với ID: " + orderId));

        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Đơn hàng đã kết thúc, không thể nhận xử lý");
        }

        User actor = userService.getEntityByEmail(actorEmail);
        if (order.getAssignedToEmail() != null) {
            if (order.getAssignedToEmail().equalsIgnoreCase(actor.getEmail())) {
                return toDto(order);
            }
            throw new BadRequestException("Đơn hàng #" + order.getOrderCode() + " đang được "
                    + order.getAssignedToName() + " xử lý. Chỉ 1 nhân viên được thao tác trên mỗi đơn!");
        }

        order.setAssignedToEmail(actor.getEmail());
        order.setAssignedToName(actor.getFullName());
        order.setAssignedAt(LocalDateTime.now());
        Order saved = orderRepository.save(order);

        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "CLAIM_ORDER",
                    "ORDER",
                    saved.getOrderCode(),
                    actor.getFullName() + " đã nhận xử lý đơn " + saved.getOrderCode(),
                    "Khách hàng: " + saved.getShippingName() + " | Tổng tiền: " + saved.getTotalAmount()
            );
        }
        broadcastOrderEvent("ORDER_CLAIMED", saved, actor.getFullName());
        return toDto(saved);
    }

    @Transactional
    public OrderDto releaseOrder(Long orderId, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với ID: " + orderId));

        if (order.getAssignedToEmail() == null) {
            return toDto(order);
        }

        User actor = userService.getEntityByEmail(actorEmail);
        boolean isOwner = order.getAssignedToEmail().equalsIgnoreCase(actor.getEmail());
        if (!isOwner && !actor.getRole().isSuperAdmin()) {
            throw new BadRequestException("Bạn không thể nhả đơn hàng đang do "
                    + order.getAssignedToName() + " phụ trách");
        }

        String previousOwner = order.getAssignedToName();
        order.setAssignedToEmail(null);
        order.setAssignedToName(null);
        order.setAssignedAt(null);
        Order saved = orderRepository.save(order);

        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "RELEASE_ORDER",
                    "ORDER",
                    saved.getOrderCode(),
                    (isOwner ? actor.getFullName() + " đã nhả đơn " : actor.getFullName() + " đã thu hồi đơn ")
                            + saved.getOrderCode() + (previousOwner != null ? " (từ " + previousOwner + ")" : ""),
                    null
            );
        }
        broadcastOrderEvent("ORDER_RELEASED", saved, actor.getFullName());
        return toDto(saved);
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, OrderStatus newStatus) {
        return updateOrderStatus(orderId, newStatus, null, null);
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, OrderStatus newStatus, String actorEmail) {
        return updateOrderStatus(orderId, newStatus, actorEmail, null);
    }

    private void validateStatusTransition(OrderStatus oldStatus, OrderStatus newStatus) {
        if (oldStatus == OrderStatus.COMPLETED) {
            throw new BadRequestException("Đơn hàng đã hoàn thành, không thể thay đổi trạng thái hoặc hủy.");
        }
        if (oldStatus == OrderStatus.CANCELLED) {
            throw new BadRequestException("Đơn hàng đã hủy, không thể thay đổi trạng thái.");
        }
        if (oldStatus == OrderStatus.PENDING && newStatus == OrderStatus.COMPLETED) {
            throw new BadRequestException("Không thể chuyển thẳng từ Chờ xác nhận sang Hoàn thành. Đơn hàng phải qua bước Đang giao.");
        }
        if (oldStatus == OrderStatus.SHIPPING && newStatus == OrderStatus.PENDING) {
            throw new BadRequestException("Không thể chuyển ngược từ Đang giao về Chờ xác nhận.");
        }
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, OrderStatus newStatus, String actorEmail, String cancelReason) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với ID: " + orderId));

        OrderStatus oldStatus = order.getStatus();
        if (oldStatus == newStatus) {
            return toDto(order);
        }
        validateStatusTransition(oldStatus, newStatus);

        String actorName = null;
        if (actorEmail != null) {
            if (order.getAssignedToEmail() == null) {
                User actor = userService.getEntityByEmail(actorEmail);
                order.setAssignedToEmail(actor.getEmail());
                order.setAssignedToName(actor.getFullName());
                order.setAssignedAt(LocalDateTime.now());
                actorName = actor.getFullName();
            } else if (!order.getAssignedToEmail().equalsIgnoreCase(actorEmail)) {
                throw new BadRequestException("Đơn hàng #" + order.getOrderCode() + " đang được "
                        + order.getAssignedToName() + " xử lý. Bạn không thể thay đổi trạng thái đơn này!");
            } else {
                actorName = order.getAssignedToName();
            }
        }

        String eventType = "ORDER_STATUS_UPDATED";
        if (newStatus == OrderStatus.SHIPPING) {
            order.setShippedAt(LocalDateTime.now());
        } else if (newStatus == OrderStatus.CANCELLED) {
            String cleanReason;
            if (actorEmail != null) {
                cleanReason = cancelReason != null ? cancelReason.trim() : "";
                if (cleanReason.length() < 3) {
                    throw new BadRequestException("Vui lòng nhập lý do hủy đơn (tối thiểu 3 ký tự)");
                }
                if (cleanReason.length() > 300) {
                    cleanReason = cleanReason.substring(0, 300);
                }
                order.setCancelledBy(actorName != null ? actorName : actorEmail);
            } else {
                cleanReason = (cancelReason != null && !cancelReason.isBlank())
                        ? cancelReason.trim()
                        : "Hệ thống hủy đơn";
                order.setCancelledBy("Hệ thống");
            }
            order.setCancelReason(cleanReason);
            order.setCancelledAt(LocalDateTime.now());
            if (order.isPaid()) {
                order.setRefundStatus(RefundStatus.PENDING_REFUND);
                order.setRefundAmount(order.getTotalAmount());
            }
            refundOrderResources(order);
            eventType = "ORDER_CANCELLED";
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
            broadcastOrderEvent("ORDER_STATUS_UPDATED", saved, actorName);
            broadcastCustomerOrderNotification(
                    "ORDER_STATUS_UPDATED",
                    saved,
                    "Đơn #" + saved.getOrderCode() + " đã giao thành công",
                    "Đơn hàng hoàn tất! Bảo hành điện tử & điểm thưởng (nếu có) đã được cập nhật."
            );
            return toDto(saved);
        }

        order.setStatus(newStatus);
        Order saved = orderRepository.save(order);
        logOrderStatusChange(saved, oldStatus, newStatus);
        notifyCustomerOrderStatus(saved, oldStatus, newStatus, List.of());
        broadcastOrderEvent(eventType, saved, actorName);
        if (newStatus == OrderStatus.SHIPPING) {
            broadcastCustomerOrderNotification(
                    "ORDER_STATUS_UPDATED",
                    saved,
                    "Đơn #" + saved.getOrderCode() + " đang được giao",
                    "Đơn hàng đã bàn giao cho đơn vị vận chuyển."
            );
        } else if (newStatus == OrderStatus.CANCELLED) {
            String msg = "Lý do: " + (saved.getCancelReason() != null ? saved.getCancelReason() : "Đã hủy đơn");
            if (saved.getRefundStatus() == RefundStatus.PENDING_REFUND) {
                msg += " • Yêu cầu hoàn tiền " + formatVndAmount(saved.getRefundAmount()) + " đang chờ xử lý.";
            }
            broadcastCustomerOrderNotification(
                    "ORDER_CANCELLED",
                    saved,
                    "Đơn #" + saved.getOrderCode() + " đã bị hủy",
                    msg
            );
        }
        return toDto(saved);
    }

    @Transactional
    public OrderDto confirmRefund(Long orderId, ConfirmRefundRequest request, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với ID: " + orderId));
        User actor = userService.getEntityByEmail(actorEmail);

        boolean isSuperAdmin = actor.getRole() != null && actor.getRole().isSuperAdmin();
        if (!isSuperAdmin
                && order.getAssignedToEmail() != null
                && !order.getAssignedToEmail().equalsIgnoreCase(actor.getEmail())) {
            throw new BadRequestException("Đơn hàng #" + order.getOrderCode() + " đang được "
                    + order.getAssignedToName() + " xử lý. Bạn không thể xác nhận hoàn tiền đơn này!");
        }
        if (order.getStatus() != OrderStatus.CANCELLED) {
            throw new BadRequestException("Chỉ có thể xác nhận hoàn tiền cho đơn hàng đã hủy");
        }
        if (order.getRefundStatus() != RefundStatus.PENDING_REFUND) {
            throw new BadRequestException("Đơn hàng này không ở trạng thái Chờ hoàn tiền");
        }

        String txCode = (request != null
                && request.getRefundTransactionCode() != null
                && !request.getRefundTransactionCode().isBlank())
                ? request.getRefundTransactionCode().trim()
                : "RF-" + order.getOrderCode();
        if (txCode.length() > 80) {
            txCode = txCode.substring(0, 80);
        }

        order.setRefundStatus(RefundStatus.REFUNDED);
        order.setRefundedAt(LocalDateTime.now());
        order.setRefundedBy(actor.getFullName() + " (" + actor.getEmail() + ")");
        order.setRefundTransactionCode(txCode);
        if (order.getRefundAmount() == null || order.getRefundAmount().compareTo(BigDecimal.ZERO) <= 0) {
            order.setRefundAmount(order.getTotalAmount());
        }
        Order saved = orderRepository.save(order);

        if (activityLogService != null) {
            String notePart = (request != null && request.getNote() != null && !request.getNote().isBlank())
                    ? " | Ghi chú: " + request.getNote().trim()
                    : "";
            activityLogService.logCurrent(
                    "CONFIRM_REFUND",
                    "ORDER",
                    saved.getOrderCode(),
                    "Xác nhận hoàn tiền đơn " + saved.getOrderCode() + " (" + saved.getRefundAmount() + "₫)",
                    "Mã GD: " + txCode + notePart
            );
        }
        if (chatService != null) {
            try {
                chatService.sendRefundCompletedNotification(saved);
            } catch (Exception ignored) {
                // Never rollback refund confirmation if chat notification fails
            }
        }
        broadcastOrderEvent("ORDER_REFUNDED", saved, actor.getFullName());
        broadcastCustomerOrderNotification(
                "ORDER_REFUNDED",
                saved,
                "Đơn #" + saved.getOrderCode() + " đã hoàn tiền",
                "Đã hoàn " + formatVndAmount(saved.getRefundAmount()) + " • Mã GD: " + txCode
        );
        return toDto(saved);
    }

    private void broadcastOrderEvent(String eventType, Order order, String actorName) {
        if (messagingTemplate == null || order == null) {
            return;
        }
        try {
            AdminOrderEventDto evt = new AdminOrderEventDto(
                    eventType,
                    order.getId(),
                    order.getOrderCode(),
                    order.getStatus() != null ? order.getStatus().name() : null,
                    order.getShippingName(),
                    order.getTotalAmount(),
                    order.getAssignedToEmail(),
                    order.getAssignedToName(),
                    actorName,
                    LocalDateTime.now()
            );
            messagingTemplate.convertAndSend("/topic/admin/orders", evt);
        } catch (Exception ignored) {
            // Do not break order persistence if WebSocket broadcast fails
        }
    }

    private void broadcastCustomerOrderNotification(String eventType, Order order, String title, String message) {
        if (messagingTemplate == null || order == null || order.getUser() == null || order.getUser().getId() == null) {
            return;
        }
        try {
            CustomerOrderNotificationDto dto = new CustomerOrderNotificationDto(
                    eventType,
                    order.getId(),
                    order.getOrderCode(),
                    order.getStatus() != null ? order.getStatus().name() : null,
                    order.getRefundStatus() != null ? order.getRefundStatus().name() : RefundStatus.NONE.name(),
                    title,
                    message,
                    LocalDateTime.now()
            );
            messagingTemplate.convertAndSend("/topic/orders/user-" + order.getUser().getId(), dto);
        } catch (Exception ignored) {
            // Do not break order persistence if WebSocket broadcast fails
        }
    }

    private String formatVndAmount(BigDecimal amount) {
        if (amount == null) return "0₫";
        return java.text.NumberFormat.getInstance(new java.util.Locale("vi", "VN")).format(amount) + "₫";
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
        return bulkUpdateOrderStatus(req, null);
    }

    @Transactional
    public Map<String, Object> bulkUpdateOrderStatus(BulkOrderStatusRequest req, String actorEmail) {
        if (req.getStatus() == OrderStatus.CANCELLED) {
            String cleanReason = req.getCancelReason() != null ? req.getCancelReason().trim() : "";
            if (cleanReason.length() < 3) {
                throw new BadRequestException("Vui lòng nhập lý do hủy đơn (tối thiểu 3 ký tự) khi hủy hàng loạt");
            }
        }
        int updated = 0;
        int skipped = 0;
        List<String> updatedCodes = new ArrayList<>();
        for (Long id : req.getOrderIds()) {
            Order order = orderRepository.findById(id).orElse(null);
            boolean assignedToOther = actorEmail != null
                    && order != null
                    && order.getAssignedToEmail() != null
                    && !order.getAssignedToEmail().equalsIgnoreCase(actorEmail);
            boolean invalidTransition = order == null
                    || order.getStatus() == OrderStatus.CANCELLED
                    || order.getStatus() == OrderStatus.COMPLETED
                    || order.getStatus() == req.getStatus()
                    || (order.getStatus() == OrderStatus.PENDING && req.getStatus() == OrderStatus.COMPLETED)
                    || (order.getStatus() == OrderStatus.SHIPPING && req.getStatus() == OrderStatus.PENDING);
            if (invalidTransition || assignedToOther) {
                skipped++;
                continue;
            }
            updateOrderStatus(id, req.getStatus(), actorEmail, req.getCancelReason());
            updated++;
            updatedCodes.add(order.getOrderCode());
        }
        if (activityLogService != null && updated > 0) {
            String details = "Mã đơn: " + String.join(", ", updatedCodes);
            if (req.getStatus() == OrderStatus.CANCELLED && req.getCancelReason() != null) {
                details += " | Lý do: " + req.getCancelReason().trim();
            }
            activityLogService.logCurrent(
                    "BULK_ORDER_STATUS",
                    "ORDER",
                    "BULK(" + updated + ")",
                    "Cập nhật hàng loạt " + updated + " đơn hàng sang " + req.getStatus(),
                    details
            );
        }
        return Map.of(
                "updatedCount", updated,
                "skippedCount", skipped,
                "message", "Đã cập nhật " + updated + " đơn hàng" + (skipped > 0 ? " (bỏ qua " + skipped + " đơn không hợp lệ hoặc đang do nhân viên khác xử lý)" : "")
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
        dto.setRefundStatus(order.getRefundStatus() != null ? order.getRefundStatus().name() : RefundStatus.NONE.name());
        dto.setRefundAmount(order.getRefundAmount() != null ? order.getRefundAmount() : BigDecimal.ZERO);
        dto.setRefundTransactionCode(order.getRefundTransactionCode());
        dto.setRefundedAt(order.getRefundedAt());
        dto.setRefundedBy(order.getRefundedBy());
        dto.setCancelReason(order.getCancelReason());
        dto.setCancelledBy(order.getCancelledBy());
        dto.setUpdatedAt(order.getUpdatedAt());
        dto.setAssignedToEmail(order.getAssignedToEmail());
        dto.setAssignedToName(order.getAssignedToName());
        dto.setAssignedAt(order.getAssignedAt());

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
