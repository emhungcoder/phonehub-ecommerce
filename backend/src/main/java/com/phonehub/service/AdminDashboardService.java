package com.phonehub.service;

import com.phonehub.dto.BrandRevenueDto;
import com.phonehub.dto.DailyRevenuePointDto;
import com.phonehub.dto.DashboardStatsDto;
import com.phonehub.dto.TopSellingProductDto;
import com.phonehub.entity.*;
import com.phonehub.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AdminDashboardService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final OrderService orderService;
    private final ProductService productService;
    private final TradeInRequestRepository tradeInRepository;
    private final RmaRequestRepository rmaRepository;

    public AdminDashboardService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            ChatMessageRepository chatMessageRepository,
            OrderService orderService,
            ProductService productService
    ) {
        this(orderRepository, orderItemRepository, productRepository, userRepository,
                chatMessageRepository, orderService, productService, null, null);
    }

    @Autowired
    public AdminDashboardService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            ChatMessageRepository chatMessageRepository,
            OrderService orderService,
            ProductService productService,
            TradeInRequestRepository tradeInRepository,
            RmaRequestRepository rmaRepository
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.orderService = orderService;
        this.productService = productService;
        this.tradeInRepository = tradeInRepository;
        this.rmaRepository = rmaRepository;
    }

    @Transactional(readOnly = true)
    public DashboardStatsDto getDashboardStats() {
        DashboardStatsDto stats = new DashboardStatsDto();

        BigDecimal revenue = orderRepository.sumTotalRevenueExcludingStatus(OrderStatus.CANCELLED);
        stats.setTotalRevenue(revenue != null ? revenue : BigDecimal.ZERO);
        stats.setTotalOrders(orderRepository.count());

        List<Product> allProducts = productRepository.findAll();
        stats.setTotalProducts(allProducts.size());
        stats.setPhoneCount(allProducts.stream()
                .filter(p -> p.getCategory() == null || "PHONE".equalsIgnoreCase(p.getCategory()))
                .count());
        stats.setAccessoryCount(allProducts.stream()
                .filter(p -> p.getCategory() != null && !"PHONE".equalsIgnoreCase(p.getCategory()))
                .count());
        stats.setOutOfStockCount(allProducts.stream().filter(p -> p.getStock() <= 0).count());
        stats.setLowStockCount(allProducts.stream().filter(p -> p.getStock() > 0 && p.getStock() <= 10).count());

        stats.setTotalCustomers(userRepository.countByRole(Role.ROLE_USER));
        stats.setUnreadChatCount(chatMessageRepository.countBySenderRoleAndReadByAdminFalse("CUSTOMER"));

        Map<String, Long> ordersByStatus = new LinkedHashMap<>();
        for (OrderStatus status : OrderStatus.values()) {
            ordersByStatus.put(status.name(), orderRepository.countByStatus(status));
        }
        stats.setOrdersByStatus(ordersByStatus);

        stats.setRecentOrders(orderRepository.findTop5ByOrderByCreatedAtDesc()
                .stream()
                .map(orderService::toDto)
                .toList());

        stats.setLowStockProducts(productRepository.findTop5ByActiveTrueAndStockLessThanEqualOrderByStockAsc(15)
                .stream()
                .map(productService::toDto)
                .toList());

        stats.setTopSellingProducts(computeTopSellingProducts(allProducts));

        List<Order> allOrders = orderRepository.findAll();
        List<DailyRevenuePointDto> series30d = computeDailyRevenueSeries(allOrders, 30);
        stats.setRevenueSeries30d(series30d);
        stats.setRevenueSeries7d(series30d.subList(Math.max(0, series30d.size() - 7), series30d.size()));

        stats.setRevenueByBrand(computeRevenueByBrand(allOrders, allProducts));

        long cancelledCount = allOrders.stream().filter(o -> o.getStatus() == OrderStatus.CANCELLED).count();
        stats.setCancelledOrdersCount(cancelledCount);
        double cancelRate = allOrders.isEmpty()
                ? 0.0
                : Math.round((cancelledCount * 1000.0) / allOrders.size()) / 10.0;
        stats.setCancelRatePercent(cancelRate);

        long pendingRefunds = allOrders.stream()
                .filter(o -> o.getRefundStatus() == RefundStatus.PENDING_REFUND)
                .count();
        BigDecimal refundedTotal = allOrders.stream()
                .filter(o -> o.getRefundStatus() == RefundStatus.REFUNDED)
                .map(o -> o.getRefundAmount() != null ? o.getRefundAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        stats.setPendingRefundCount(pendingRefunds);
        stats.setRefundedTotalAmount(refundedTotal);

        stats.setPendingTradeInCount(tradeInRepository != null
                ? tradeInRepository.countByStatus(TradeInRequest.TradeInStatus.PENDING) : 0);
        stats.setPendingRmaCount(rmaRepository != null
                ? rmaRepository.countByStatus(RmaRequest.RmaStatus.REQUESTED) : 0);

        return stats;
    }

    @Transactional(readOnly = true)
    public byte[] exportOrdersCsv(LocalDate from, LocalDate to, OrderStatus status) {
        List<Order> orders = orderRepository.findAll().stream()
                .filter(o -> status == null || o.getStatus() == status)
                .filter(o -> {
                    if (o.getCreatedAt() == null) return from == null && to == null;
                    LocalDate d = o.getCreatedAt().toLocalDate();
                    if (from != null && d.isBefore(from)) return false;
                    if (to != null && d.isAfter(to)) return false;
                    return true;
                })
                .sorted(Comparator.comparing(Order::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        DateTimeFormatter dtFmt = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // UTF-8 BOM for Microsoft Excel Vietnamese compatibility
        sb.append("Mã đơn,Ngày đặt,Khách hàng,SĐT,Địa chỉ,Sản phẩm,Tạm tính,Giảm giá,Phí ship,Tổng tiền,Thanh toán,Trạng thái,Hoàn tiền,Người xử lý,Lý do hủy\n");

        for (Order o : orders) {
            String itemsSummary = o.getItems() == null ? "" : o.getItems().stream()
                    .map(i -> i.getProductName() + " x" + i.getQuantity())
                    .collect(Collectors.joining("; "));
            BigDecimal totalDiscount = safeBig(o.getVoucherDiscount())
                    .add(safeBig(o.getPointsDiscount()))
                    .add(safeBig(o.getComboDiscount()));
            sb.append(csvCell(o.getOrderCode())).append(',')
                    .append(csvCell(o.getCreatedAt() != null ? o.getCreatedAt().format(dtFmt) : "")).append(',')
                    .append(csvCell(o.getShippingName())).append(',')
                    .append(csvCell(o.getShippingPhone())).append(',')
                    .append(csvCell(o.getShippingAddress())).append(',')
                    .append(csvCell(itemsSummary)).append(',')
                    .append(safeBig(o.getSubtotal()).toPlainString()).append(',')
                    .append(totalDiscount.toPlainString()).append(',')
                    .append(safeBig(o.getShippingFee()).toPlainString()).append(',')
                    .append(safeBig(o.getTotalAmount()).toPlainString()).append(',')
                    .append(csvCell((o.getPaymentMethod() != null ? o.getPaymentMethod().name() : "") + (o.isPaid() ? " (Đã TT)" : " (Chưa TT)"))).append(',')
                    .append(csvCell(o.getStatus() != null ? o.getStatus().name() : "")).append(',')
                    .append(csvCell(o.getRefundStatus() != null ? o.getRefundStatus().name() : "NONE")).append(',')
                    .append(csvCell(o.getAssignedToName() != null ? o.getAssignedToName() : "")).append(',')
                    .append(csvCell(o.getCancelReason() != null ? o.getCancelReason() : ""))
                    .append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String csvCell(String value) {
        if (value == null) return "\"\"";
        String escaped = value.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ");
        return "\"" + escaped + "\"";
    }

    private BigDecimal safeBig(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }

    private List<BrandRevenueDto> computeRevenueByBrand(List<Order> allOrders, List<Product> allProducts) {
        Map<Long, String> brandByProductId = new HashMap<>();
        for (Product p : allProducts) {
            if (p.getId() != null) {
                brandByProductId.put(p.getId(), p.getBrand() != null && !p.getBrand().isBlank() ? p.getBrand() : "Khác");
            }
        }
        Map<String, BigDecimal> revenueMap = new HashMap<>();
        Map<String, Long> unitsMap = new HashMap<>();
        Map<String, Set<Long>> ordersMap = new HashMap<>();

        for (Order o : allOrders) {
            if (o.getStatus() == OrderStatus.CANCELLED || o.getItems() == null) continue;
            for (OrderItem item : o.getItems()) {
                if ("ACCESSORY".equalsIgnoreCase(item.getItemType())) {
                    revenueMap.merge("Phụ kiện Combo", safeBig(item.getLineTotal()), BigDecimal::add);
                    unitsMap.merge("Phụ kiện Combo", (long) item.getQuantity(), Long::sum);
                    ordersMap.computeIfAbsent("Phụ kiện Combo", k -> new HashSet<>()).add(o.getId());
                    continue;
                }
                String brand = brandByProductId.getOrDefault(item.getProductId(), "Khác");
                revenueMap.merge(brand, safeBig(item.getLineTotal()), BigDecimal::add);
                unitsMap.merge(brand, (long) item.getQuantity(), Long::sum);
                ordersMap.computeIfAbsent(brand, k -> new HashSet<>()).add(o.getId());
            }
        }

        return revenueMap.entrySet().stream()
                .map(e -> new BrandRevenueDto(
                        e.getKey(),
                        e.getValue(),
                        unitsMap.getOrDefault(e.getKey(), 0L),
                        ordersMap.getOrDefault(e.getKey(), Set.of()).size()
                ))
                .sorted(Comparator.comparing(BrandRevenueDto::revenue).reversed())
                .limit(8)
                .toList();
    }

    private List<DailyRevenuePointDto> computeDailyRevenueSeries(List<Order> allOrders, int days) {
        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays(days - 1L);
        DateTimeFormatter labelFmt = DateTimeFormatter.ofPattern("dd/MM");

        Map<LocalDate, BigDecimal> revenueByDay = new LinkedHashMap<>();
        Map<LocalDate, Long> countByDay = new LinkedHashMap<>();
        for (int i = 0; i < days; i++) {
            LocalDate d = startDate.plusDays(i);
            revenueByDay.put(d, BigDecimal.ZERO);
            countByDay.put(d, 0L);
        }

        for (Order o : allOrders) {
            if (o.getStatus() == OrderStatus.CANCELLED || o.getCreatedAt() == null) continue;
            LocalDate d = o.getCreatedAt().toLocalDate();
            if (!d.isBefore(startDate) && !d.isAfter(today)) {
                revenueByDay.merge(d, o.getTotalAmount() != null ? o.getTotalAmount() : BigDecimal.ZERO, BigDecimal::add);
                countByDay.merge(d, 1L, Long::sum);
            }
        }

        List<DailyRevenuePointDto> series = new ArrayList<>(days);
        for (LocalDate d : revenueByDay.keySet()) {
            series.add(new DailyRevenuePointDto(
                    d.toString(),
                    d.format(labelFmt),
                    revenueByDay.get(d),
                    countByDay.get(d)
            ));
        }
        return series;
    }

    private List<TopSellingProductDto> computeTopSellingProducts(List<Product> allProducts) {
        Map<Long, Integer> orderUnitsByProduct = new HashMap<>();
        Map<Long, BigDecimal> orderRevenueByProduct = new HashMap<>();

        List<Object[]> rows = orderItemRepository.aggregateSalesByProductExcludingStatus(OrderStatus.CANCELLED);
        for (Object[] row : rows) {
            if (row[0] == null) continue;
            Long productId = ((Number) row[0]).longValue();
            int qty = row[1] != null ? ((Number) row[1]).intValue() : 0;
            BigDecimal rev = row[2] instanceof BigDecimal bd ? bd : BigDecimal.valueOf(((Number) row[2]).longValue());
            orderUnitsByProduct.put(productId, qty);
            orderRevenueByProduct.put(productId, rev);
        }

        return allProducts.stream()
                .filter(Product::isActive)
                .map(p -> {
                    int historicalSold = p.getSoldCount() != null ? p.getSoldCount() : 0;
                    int orderSold = orderUnitsByProduct.getOrDefault(p.getId(), 0);
                    int units = Math.max(historicalSold, orderSold);
                    BigDecimal computedRevenue = orderRevenueByProduct.containsKey(p.getId()) && orderSold >= historicalSold
                            ? orderRevenueByProduct.get(p.getId())
                            : p.getPrice().multiply(BigDecimal.valueOf(units));

                    return new TopSellingProductDto(
                            p.getId(),
                            p.getName(),
                            p.getBrand(),
                            p.getCategory() != null ? p.getCategory() : "PHONE",
                            p.getThumbnail(),
                            p.getPrice(),
                            units,
                            computedRevenue,
                            p.getStock()
                    );
                })
                .sorted(Comparator.comparingInt(TopSellingProductDto::unitsSold).reversed()
                        .thenComparing(TopSellingProductDto::revenue, Comparator.reverseOrder()))
                .limit(10)
                .toList();
    }
}
