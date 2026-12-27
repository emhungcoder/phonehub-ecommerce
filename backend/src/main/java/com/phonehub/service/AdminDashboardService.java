package com.phonehub.service;

import com.phonehub.dto.DailyRevenuePointDto;
import com.phonehub.dto.DashboardStatsDto;
import com.phonehub.dto.TopSellingProductDto;
import com.phonehub.entity.Order;
import com.phonehub.entity.OrderStatus;
import com.phonehub.entity.Product;
import com.phonehub.entity.Role;
import com.phonehub.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AdminDashboardService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final OrderService orderService;
    private final ProductService productService;

    public AdminDashboardService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            ChatMessageRepository chatMessageRepository,
            OrderService orderService,
            ProductService productService
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.orderService = orderService;
        this.productService = productService;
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

        List<DailyRevenuePointDto> series30d = computeDailyRevenueSeries(30);
        stats.setRevenueSeries30d(series30d);
        stats.setRevenueSeries7d(series30d.subList(Math.max(0, series30d.size() - 7), series30d.size()));

        return stats;
    }

    private List<DailyRevenuePointDto> computeDailyRevenueSeries(int days) {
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

        List<Order> allOrders = orderRepository.findAll();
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
