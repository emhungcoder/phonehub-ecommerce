package com.phonehub.repository;

import com.phonehub.entity.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    /** Ảnh đang được snapshot trong lịch sử đơn hàng thì không được xóa file vật lý. */
    boolean existsByProductThumbnail(String productThumbnail);
}
