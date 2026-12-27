package com.phonehub.service;

import com.phonehub.dto.CreateReviewRequest;
import com.phonehub.dto.ReviewDto;
import com.phonehub.entity.OrderStatus;
import com.phonehub.entity.Product;
import com.phonehub.entity.ProductReview;
import com.phonehub.entity.User;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.ProductReviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class ReviewService {

    private final ProductReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final UserService userService;

    public ReviewService(
            ProductReviewRepository reviewRepository,
            ProductRepository productRepository,
            OrderRepository orderRepository,
            UserService userService
    ) {
        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> getProductReviews(Long productId) {
        return reviewRepository.findByProductIdOrderByCreatedAtDesc(productId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkEligibility(Long productId, String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        boolean alreadyReviewed = reviewRepository.existsByUserIdAndProductId(user.getId(), productId);
        List<Long> completedOrders = orderRepository.findOrderIdsByUserAndStatusAndProduct(
                user.getId(), OrderStatus.COMPLETED, productId
        );
        boolean canReview = !alreadyReviewed && !completedOrders.isEmpty();
        String reason = alreadyReviewed
                ? "Bạn đã đánh giá sản phẩm này rồi"
                : completedOrders.isEmpty()
                ? "Chỉ tài khoản đã mua và hoàn thành đơn hàng sản phẩm này mới có thể đánh giá"
                : "Đủ điều kiện đánh giá Đã mua hàng";

        return Map.of(
                "canReview", canReview,
                "alreadyReviewed", alreadyReviewed,
                "hasCompletedOrder", !completedOrders.isEmpty(),
                "reason", reason
        );
    }

    @Transactional
    public ReviewDto createReview(Long productId, String userEmail, CreateReviewRequest req) {
        User user = userService.getEntityByEmail(userEmail);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));

        if (reviewRepository.existsByUserIdAndProductId(user.getId(), productId)) {
            throw new BadRequestException("Bạn đã gửi đánh giá cho sản phẩm này rồi");
        }

        List<Long> completedOrderIds = orderRepository.findOrderIdsByUserAndStatusAndProduct(
                user.getId(), OrderStatus.COMPLETED, productId
        );
        if (completedOrderIds.isEmpty()) {
            throw new BadRequestException("Chỉ khách hàng có đơn hàng đã Hoàn thành chứa sản phẩm này mới được viết đánh giá");
        }

        ProductReview review = new ProductReview();
        review.setProduct(product);
        review.setUser(user);
        review.setOrderId(completedOrderIds.get(0));
        review.setRating(req.getRating());
        review.setComment(req.getComment().trim());
        review.setVerifiedPurchase(true);
        if (req.getImages() != null) {
            review.setImages(req.getImages().stream()
                    .filter(u -> u != null && !u.isBlank())
                    .limit(5)
                    .toList());
        }

        ProductReview saved = reviewRepository.save(review);

        // Recalculate product rating smoothly
        int oldCount = product.getReviewCount() != null ? product.getReviewCount() : 0;
        double oldRating = product.getRating() != null ? product.getRating() : 4.8;
        int nextCount = oldCount + 1;
        double nextRating = Math.round(((oldRating * oldCount + req.getRating()) / nextCount) * 10.0) / 10.0;
        product.setReviewCount(nextCount);
        product.setRating(nextRating);
        productRepository.save(product);

        return toDto(saved);
    }

    private ReviewDto toDto(ProductReview r) {
        return new ReviewDto(
                r.getId(),
                r.getProduct().getId(),
                r.getUser().getId(),
                r.getUser().getFullName(),
                r.getUser().getMembershipTier() != null ? r.getUser().getMembershipTier().getDisplayName() : "Thành viên",
                r.getRating(),
                r.getComment(),
                r.getImages(),
                r.isVerifiedPurchase(),
                r.getCreatedAt()
        );
    }
}
