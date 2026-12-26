package com.phonehub.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class DashboardStatsDto {
    private BigDecimal totalRevenue;
    private long totalOrders;
    private long totalProducts;
    private long phoneCount;
    private long accessoryCount;
    private long totalCustomers;
    private long outOfStockCount;
    private long lowStockCount;
    private long unreadChatCount;
    private Map<String, Long> ordersByStatus;
    private List<OrderDto> recentOrders;
    private List<ProductDto> lowStockProducts;
    private List<TopSellingProductDto> topSellingProducts;

    public BigDecimal getTotalRevenue() { return totalRevenue; }
    public void setTotalRevenue(BigDecimal totalRevenue) { this.totalRevenue = totalRevenue; }

    public long getTotalOrders() { return totalOrders; }
    public void setTotalOrders(long totalOrders) { this.totalOrders = totalOrders; }

    public long getTotalProducts() { return totalProducts; }
    public void setTotalProducts(long totalProducts) { this.totalProducts = totalProducts; }

    public long getPhoneCount() { return phoneCount; }
    public void setPhoneCount(long phoneCount) { this.phoneCount = phoneCount; }

    public long getAccessoryCount() { return accessoryCount; }
    public void setAccessoryCount(long accessoryCount) { this.accessoryCount = accessoryCount; }

    public long getTotalCustomers() { return totalCustomers; }
    public void setTotalCustomers(long totalCustomers) { this.totalCustomers = totalCustomers; }

    public long getOutOfStockCount() { return outOfStockCount; }
    public void setOutOfStockCount(long outOfStockCount) { this.outOfStockCount = outOfStockCount; }

    public long getLowStockCount() { return lowStockCount; }
    public void setLowStockCount(long lowStockCount) { this.lowStockCount = lowStockCount; }

    public long getUnreadChatCount() { return unreadChatCount; }
    public void setUnreadChatCount(long unreadChatCount) { this.unreadChatCount = unreadChatCount; }

    public Map<String, Long> getOrdersByStatus() { return ordersByStatus; }
    public void setOrdersByStatus(Map<String, Long> ordersByStatus) { this.ordersByStatus = ordersByStatus; }

    public List<OrderDto> getRecentOrders() { return recentOrders; }
    public void setRecentOrders(List<OrderDto> recentOrders) { this.recentOrders = recentOrders; }

    public List<ProductDto> getLowStockProducts() { return lowStockProducts; }
    public void setLowStockProducts(List<ProductDto> lowStockProducts) { this.lowStockProducts = lowStockProducts; }

    public List<TopSellingProductDto> getTopSellingProducts() { return topSellingProducts; }
    public void setTopSellingProducts(List<TopSellingProductDto> topSellingProducts) { this.topSellingProducts = topSellingProducts; }
}
