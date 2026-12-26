package com.phonehub.controller;

import com.phonehub.dto.CreateReviewRequest;
import com.phonehub.dto.ReviewDto;
import com.phonehub.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/products/{productId}/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public ResponseEntity<List<ReviewDto>> getReviews(@PathVariable Long productId) {
        return ResponseEntity.ok(reviewService.getProductReviews(productId));
    }

    @GetMapping("/eligibility")
    public ResponseEntity<Map<String, Object>> checkEligibility(
            @PathVariable Long productId,
            Authentication authentication
    ) {
        if (authentication == null) {
            return ResponseEntity.ok(Map.of(
                    "canReview", false,
                    "alreadyReviewed", false,
                    "hasCompletedOrder", false,
                    "reason", "Vui lòng đăng nhập để kiểm tra điều kiện đánh giá"
            ));
        }
        return ResponseEntity.ok(reviewService.checkEligibility(productId, authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<ReviewDto> createReview(
            @PathVariable Long productId,
            Authentication authentication,
            @Valid @RequestBody CreateReviewRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reviewService.createReview(productId, authentication.getName(), request));
    }
}
