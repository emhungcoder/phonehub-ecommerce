package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.ProductRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Random;

@Service
public class OrderService {

    private static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(5_000_000L);
    private static final BigDecimal STANDARD_SHIPPING_FEE = BigDecimal.valueOf(30_000L);

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserService userService;
    private final Random random = new Random();

    public OrderService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            UserService userService
    ) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.userService = userService;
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
            orderItem.setProductName(product.getName());
            orderItem.setProductThumbnail(product.getThumbnail());
            orderItem.setColor(selectedColor);
            orderItem.setStorage(selectedStorage);
            orderItem.setUnitPrice(unitPrice);
            orderItem.setQuantity(itemReq.getQuantity());
            orderItem.setLineTotal(lineTotal);

            order.addItem(orderItem);
        }

        BigDecimal shippingFee = subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0
                ? BigDecimal.ZERO
                : STANDARD_SHIPPING_FEE;

        order.setSubtotal(subtotal);
        order.setShippingFee(shippingFee);
        order.setTotalAmount(subtotal.add(shippingFee));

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
        User user = userService.getEntityByEmail(userEmail);
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        if (!order.getUser().getId().equals(user.getId()) && user.getRole() != Role.ROLE_ADMIN) {
            throw new BadRequestException("Bạn không có quyền xem đơn hàng này");
        }
        return toDto(order);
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
        restoreStockForOrder(order);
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

        if (newStatus == OrderStatus.CANCELLED) {
            restoreStockForOrder(order);
        } else if (newStatus == OrderStatus.COMPLETED) {
            order.setPaid(true);
        }

        order.setStatus(newStatus);
        return toDto(orderRepository.save(order));
    }

    private void restoreStockForOrder(Order order) {
        for (OrderItem item : order.getItems()) {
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
        dto.setTotalAmount(order.getTotalAmount());
        dto.setCreatedAt(order.getCreatedAt());
        dto.setUpdatedAt(order.getUpdatedAt());

        List<OrderItemDto> itemDtos = order.getItems().stream().map(item -> {
            OrderItemDto iDto = new OrderItemDto();
            iDto.setId(item.getId());
            iDto.setProductId(item.getProductId());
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
        return dto;
    }
}
