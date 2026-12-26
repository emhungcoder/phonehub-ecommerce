package com.phonehub.service;

import com.phonehub.dto.BranchStockDto;
import com.phonehub.dto.CreateReservationRequest;
import com.phonehub.dto.ReservationDto;
import com.phonehub.entity.*;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Random;

@Service
public class ClickCollectService {

    private static final Logger log = LoggerFactory.getLogger(ClickCollectService.class);

    private final BranchRepository branchRepository;
    private final BranchStockRepository branchStockRepository;
    private final StockReservationRepository reservationRepository;
    private final ProductRepository productRepository;
    private final UserService userService;
    private final Random random = new Random();

    public ClickCollectService(
            BranchRepository branchRepository,
            BranchStockRepository branchStockRepository,
            StockReservationRepository reservationRepository,
            ProductRepository productRepository,
            UserService userService
    ) {
        this.branchRepository = branchRepository;
        this.branchStockRepository = branchStockRepository;
        this.reservationRepository = reservationRepository;
        this.productRepository = productRepository;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<Branch> getAllBranches() {
        return branchRepository.findAllByOrderByCityAscNameAsc();
    }

    @Transactional(readOnly = true)
    public List<BranchStockDto> getBranchStocksForProduct(Long productId) {
        return branchStockRepository.findByProductIdOrderByQuantityDesc(productId)
                .stream()
                .map(bs -> new BranchStockDto(
                        bs.getBranch().getId(),
                        bs.getBranch().getName(),
                        bs.getBranch().getCity(),
                        bs.getBranch().getAddress(),
                        bs.getBranch().getPhone(),
                        bs.getBranch().getOpenHours(),
                        bs.getQuantity()
                ))
                .toList();
    }

    @Transactional
    public ReservationDto createReservation(String userEmail, CreateReservationRequest req) {
        User user = userService.getEntityByEmail(userEmail);
        Product product = productRepository.findById(req.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        Branch branch = branchRepository.findById(req.getBranchId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy chi nhánh"));

        int qty = req.getQuantity() != null ? req.getQuantity() : 1;
        BranchStock stock = branchStockRepository.findByBranchIdAndProductId(branch.getId(), product.getId())
                .orElseThrow(() -> new BadRequestException("Sản phẩm hiện không có sẵn tại chi nhánh này"));

        if (stock.getQuantity() < qty) {
            throw new BadRequestException("Chi nhánh " + branch.getName() + " chỉ còn " + stock.getQuantity() + " máy");
        }

        stock.setQuantity(stock.getQuantity() - qty);
        branchStockRepository.save(stock);

        StockReservation reservation = new StockReservation();
        reservation.setReservationCode("CC-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"))
                + "-" + (1000 + random.nextInt(9000)));
        reservation.setUser(user);
        reservation.setBranch(branch);
        reservation.setProduct(product);
        reservation.setColor(req.getColor());
        reservation.setStorage(req.getStorage() != null ? req.getStorage() : product.getStorage());
        reservation.setQuantity(qty);
        reservation.setCustomerName(req.getCustomerName().trim());
        reservation.setCustomerPhone(req.getCustomerPhone().trim());
        reservation.setStatus(StockReservation.ReservationStatus.ACTIVE);
        reservation.setExpiresAt(LocalDateTime.now().plusHours(24));

        return toDto(reservationRepository.save(reservation));
    }

    @Transactional(readOnly = true)
    public List<ReservationDto> getMyReservations(String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        return reservationRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReservationDto> getAllReservations() {
        return reservationRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public ReservationDto cancelReservation(String userEmail, Long reservationId) {
        User user = userService.getEntityByEmail(userEmail);
        StockReservation r = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiếu giữ hàng"));

        if (!r.getUser().getId().equals(user.getId()) && user.getRole() != Role.ROLE_ADMIN) {
            throw new BadRequestException("Bạn không có quyền hủy phiếu giữ hàng này");
        }
        if (r.getStatus() != StockReservation.ReservationStatus.ACTIVE) {
            throw new BadRequestException("Chỉ có thể hủy phiếu giữ hàng đang hiệu lực");
        }

        r.setStatus(StockReservation.ReservationStatus.CANCELLED);
        restoreBranchStock(r);
        return toDto(reservationRepository.save(r));
    }

    @Transactional
    public ReservationDto completeReservation(Long reservationId) {
        StockReservation r = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiếu giữ hàng"));
        if (r.getStatus() != StockReservation.ReservationStatus.ACTIVE) {
            throw new BadRequestException("Phiếu giữ hàng không còn hiệu lực");
        }
        r.setStatus(StockReservation.ReservationStatus.COMPLETED);
        return toDto(reservationRepository.save(r));
    }

    /**
     * Job tự động chạy mỗi phút: hủy các phiếu giữ hàng 24h đã quá hạn và hoàn lại tồn kho chi nhánh.
     */
    @Scheduled(fixedRate = 60000)
    @Transactional
    public void expireOverdueReservations() {
        List<StockReservation> expired = reservationRepository.findByStatusAndExpiresAtBefore(
                StockReservation.ReservationStatus.ACTIVE,
                LocalDateTime.now()
        );
        if (expired.isEmpty()) return;

        for (StockReservation r : expired) {
            r.setStatus(StockReservation.ReservationStatus.EXPIRED);
            restoreBranchStock(r);
            reservationRepository.save(r);
        }
        log.info("Auto-expired {} overdue Click & Collect reservation(s) and restored branch stock.", expired.size());
    }

    private void restoreBranchStock(StockReservation r) {
        branchStockRepository.findByBranchIdAndProductId(r.getBranch().getId(), r.getProduct().getId())
                .ifPresent(bs -> {
                    bs.setQuantity(bs.getQuantity() + r.getQuantity());
                    branchStockRepository.save(bs);
                });
    }

    private ReservationDto toDto(StockReservation r) {
        return new ReservationDto(
                r.getId(),
                r.getReservationCode(),
                r.getBranch().getId(),
                r.getBranch().getName(),
                r.getBranch().getAddress(),
                r.getBranch().getPhone(),
                r.getProduct().getId(),
                r.getProduct().getName(),
                r.getProduct().getThumbnail(),
                r.getColor(),
                r.getStorage(),
                r.getQuantity(),
                r.getCustomerName(),
                r.getCustomerPhone(),
                r.getStatus().name(),
                r.getExpiresAt(),
                r.getCreatedAt()
        );
    }
}
