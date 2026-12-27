package com.phonehub.repository;

import com.phonehub.entity.OrderItem;
import com.phonehub.entity.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    /** Ảnh đang được snapshot trong lịch sử đơn hàng thì không được xóa file vật lý. */
    boolean existsByProductThumbnail(String productThumbnail);

    /** Tổng hợp số lượng và doanh thu theo từng sản phẩm từ các đơn không bị hủy. */
    @Query("""
            SELECT i.productId, SUM(i.quantity), COALESCE(SUM(i.lineTotal), 0)
            FROM OrderItem i
            WHERE i.order.status <> :cancelledStatus
              AND (i.itemType IS NULL OR i.itemType <> 'ACCESSORY')
              AND i.productId IS NOT NULL
            GROUP BY i.productId
            """)
    List<Object[]> aggregateSalesByProductExcludingStatus(@Param("cancelledStatus") OrderStatus cancelledStatus);
}
