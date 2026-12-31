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
    private List<DailyRevenuePointDto> revenueSeries7d;
    private List<DailyRevenuePointDto> revenueSeries30d;
    private List<BrandRevenueDto> revenueByBrand;
    private double cancelRatePercent;
    private long cancelledOrdersCount;
    private long pendingRefundCount;
    private BigDecimal refundedTotalAmount;
    private long pendingTradeInCount;
    private long pendingRmaCount;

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

    public List<DailyRevenuePointDto> getRevenueSeries7d() { return revenueSeries7d; }
    public void setRevenueSeries7d(List<DailyRevenuePointDto> revenueSeries7d) { this.revenueSeries7d = revenueSeries7d; }

    public List<DailyRevenuePointDto> getRevenueSeries30d() { return revenueSeries30d; }
    public void setRevenueSeries30d(List<DailyRevenuePointDto> revenueSeries30d) { this.revenueSeries30d = revenueSeries30d; }

    public List<BrandRevenueDto> getRevenueByBrand() { return revenueByBrand; }
    public void setRevenueByBrand(List<BrandRevenueDto> revenueByBrand) { this.revenueByBrand = revenueByBrand; }

    public double getCancelRatePercent() { return cancelRatePercent; }
    public void setCancelRatePercent(double cancelRatePercent) { this.cancelRatePercent = cancelRatePercent; }

    public long getCancelledOrdersCount() { return cancelledOrdersCount; }
    public void setCancelledOrdersCount(long cancelledOrdersCount) { this.cancelledOrdersCount = cancelledOrdersCount; }

    public long getPendingRefundCount() { return pendingRefundCount; }
    public void setPendingRefundCount(long pendingRefundCount) { this.pendingRefundCount = pendingRefundCount; }

    public BigDecimal getRefundedTotalAmount() { return refundedTotalAmount; }
    public void setRefundedTotalAmount(BigDecimal refundedTotalAmount) { this.refundedTotalAmount = refundedTotalAmount; }

    public long getPendingTradeInCount() { return pendingTradeInCount; }
    public void setPendingTradeInCount(long pendingTradeInCount) { this.pendingTradeInCount = pendingTradeInCount; }

    public long getPendingRmaCount() { return pendingRmaCount; }
    public void setPendingRmaCount(long pendingRmaCount) { this.pendingRmaCount = pendingRmaCount; }
}
