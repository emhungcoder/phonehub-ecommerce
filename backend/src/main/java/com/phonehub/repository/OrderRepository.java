package com.phonehub.repository;

import com.phonehub.entity.Order;
import com.phonehub.entity.OrderStatus;
import com.phonehub.entity.RefundStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Order> findByOrderCode(String orderCode);

    Optional<Order> findByIdempotencyKey(String idempotencyKey);

    Page<Order> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<Order> findByStatusOrderByCreatedAtDesc(OrderStatus status, Pageable pageable);

    List<Order> findTop5ByOrderByCreatedAtDesc();

    long countByStatus(OrderStatus status);

    long countByStatusAndAssignedToEmailIsNull(OrderStatus status);

    long countByRefundStatus(RefundStatus refundStatus);

    boolean existsByUserIdAndVoucherCodeIgnoreCaseAndStatusNot(
            Long userId,
            String voucherCode,
            OrderStatus excludedStatus
    );

    @Query("SELECT DISTINCT UPPER(o.voucherCode) FROM Order o WHERE o.user.id = :userId AND o.voucherCode IS NOT NULL AND o.status <> :excludedStatus")
    Set<String> findUsedVoucherCodesByUserIdExcludingStatus(
            @Param("userId") Long userId,
            @Param("excludedStatus") OrderStatus excludedStatus
    );

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.status <> :cancelledStatus")
    BigDecimal sumTotalRevenueExcludingStatus(@Param("cancelledStatus") OrderStatus cancelledStatus);

    @Query("SELECT o.id FROM Order o JOIN o.items i WHERE o.user.id = :userId AND o.status = :status AND i.productId = :productId ORDER BY o.createdAt DESC")
    List<Long> findOrderIdsByUserAndStatusAndProduct(
            @Param("userId") Long userId,
            @Param("status") OrderStatus status,
            @Param("productId") Long productId
    );
}
