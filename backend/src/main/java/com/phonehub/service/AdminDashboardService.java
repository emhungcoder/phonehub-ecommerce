package com.phonehub.service;

import com.phonehub.dto.DashboardStatsDto;
import com.phonehub.entity.OrderStatus;
import com.phonehub.entity.Role;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class AdminDashboardService {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;
    private final ProductService productService;

    public AdminDashboardService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            OrderService orderService,
            ProductService productService
    ) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.orderService = orderService;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public DashboardStatsDto getDashboardStats() {
        DashboardStatsDto stats = new DashboardStatsDto();

        BigDecimal revenue = orderRepository.sumTotalRevenueExcludingStatus(OrderStatus.CANCELLED);
        stats.setTotalRevenue(revenue != null ? revenue : BigDecimal.ZERO);
        stats.setTotalOrders(orderRepository.count());
        stats.setTotalProducts(productRepository.count());
        stats.setTotalCustomers(userRepository.countByRole(Role.ROLE_USER));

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

        return stats;
    }
}
