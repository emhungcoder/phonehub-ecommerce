package com.phonehub.service;

import com.phonehub.dto.PriceAlertDto;
import com.phonehub.dto.PriceAlertRequest;
import com.phonehub.dto.PriceHistoryPointDto;
import com.phonehub.entity.PriceAlert;
import com.phonehub.entity.PriceHistory;
import com.phonehub.entity.Product;
import com.phonehub.entity.User;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.PriceAlertRepository;
import com.phonehub.repository.PriceHistoryRepository;
import com.phonehub.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class PriceAlertService {

    private static final Logger log = LoggerFactory.getLogger(PriceAlertService.class);

    private final PriceHistoryRepository priceHistoryRepository;
    private final PriceAlertRepository priceAlertRepository;
    private final ProductRepository productRepository;
    private final UserService userService;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${app.mail.from:no-reply@phonehub.vn}")
    private String mailFrom;

    public PriceAlertService(
            PriceHistoryRepository priceHistoryRepository,
            PriceAlertRepository priceAlertRepository,
            ProductRepository productRepository,
            UserService userService,
            ObjectProvider<JavaMailSender> mailSenderProvider
    ) {
        this.priceHistoryRepository = priceHistoryRepository;
        this.priceAlertRepository = priceAlertRepository;
        this.productRepository = productRepository;
        this.userService = userService;
        this.mailSenderProvider = mailSenderProvider;
    }

    @Transactional(readOnly = true)
    public List<PriceHistoryPointDto> getPriceHistory30Days(Long productId) {
        LocalDateTime since = LocalDateTime.now().minusDays(31);
        List<PriceHistory> points = priceHistoryRepository
                .findByProductIdAndRecordedAtAfterOrderByRecordedAtAsc(productId, since);
        if (points.isEmpty()) {
            points = priceHistoryRepository.findByProductIdOrderByRecordedAtAsc(productId);
        }
        return points.stream()
                .map(ph -> new PriceHistoryPointDto(ph.getRecordedAt(), ph.getPrice(), ph.getOriginalPrice()))
                .toList();
    }

    @Transactional
    public void recordPriceChange(Product product) {
        PriceHistory entry = new PriceHistory(
                product,
                product.getPrice(),
                product.getOriginalPrice(),
                LocalDateTime.now()
        );
        priceHistoryRepository.save(entry);
    }

    @Transactional
    public PriceAlertDto createAlert(Long productId, PriceAlertRequest request, String userEmail) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));

        PriceAlert alert = new PriceAlert();
        alert.setProduct(product);
        alert.setEmail(request.getEmail().trim().toLowerCase());
        alert.setTargetPrice(request.getTargetPrice());
        alert.setNotified(false);

        if (userEmail != null) {
            try {
                User user = userService.getEntityByEmail(userEmail);
                alert.setUserId(user.getId());
            } catch (Exception ignored) {
                // Guest email alert
            }
        }

        PriceAlert saved = priceAlertRepository.save(alert);

        // If current price already <= targetPrice, trigger async notification immediately
        if (product.getPrice().compareTo(saved.getTargetPrice()) <= 0) {
            checkAndNotifyPriceDrops(product.getId(), product.getName(), product.getPrice());
        }

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<PriceAlertDto> getMyAlerts(String userEmail) {
        User user = userService.getEntityByEmail(userEmail);
        return priceAlertRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public void deleteAlert(Long alertId, String userEmail) {
        PriceAlert alert = priceAlertRepository.findById(alertId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đăng ký cảnh báo"));
        User user = userService.getEntityByEmail(userEmail);
        if (alert.getUserId() != null && !alert.getUserId().equals(user.getId())) {
            throw new ResourceNotFoundException("Không tìm thấy đăng ký cảnh báo");
        }
        priceAlertRepository.delete(alert);
    }

    /**
     * Gửi email cảnh báo giảm giá bất đồng bộ (@Async) khi Admin cập nhật giá sản phẩm xuống dưới mức đăng ký.
     */
    @Async
    @Transactional
    public void checkAndNotifyPriceDrops(Long productId, String productName, BigDecimal newPrice) {
        List<PriceAlert> matchingAlerts = priceAlertRepository
                .findByProductIdAndNotifiedFalseAndTargetPriceGreaterThanEqual(productId, newPrice);

        if (matchingAlerts.isEmpty()) {
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        for (PriceAlert alert : matchingAlerts) {
            String subject = "[PhoneHub] Tin vui! " + productName + " đã giảm còn " + String.format("%,d₫", newPrice.longValue());
            String body = "Chào bạn,\n\nSản phẩm bạn đang theo dõi (" + productName + ") vừa giảm giá xuống còn "
                    + String.format("%,d₫", newPrice.longValue())
                    + " (thấp hơn mức giá mong muốn " + String.format("%,d₫", alert.getTargetPrice().longValue()) + ").\n"
                    + "Truy cập PhoneHub ngay để đặt mua trước khi hết ưu đãi!\n\nTrân trọng,\nPhoneHub Store";

            if (mailEnabled && mailSender != null) {
                try {
                    SimpleMailMessage mail = new SimpleMailMessage();
                    mail.setFrom(mailFrom);
                    mail.setTo(alert.getEmail());
                    mail.setSubject(subject);
                    mail.setText(body);
                    mailSender.send(mail);
                    log.info("Sent price drop email to {} for product {}", alert.getEmail(), productName);
                } catch (Exception ex) {
                    log.warn("SMTP send failed for {} (logged locally): {}", alert.getEmail(), ex.getMessage());
                }
            } else {
                log.info("[ASYNC PRICE ALERT MOCK EMAIL] To: {} | Subject: {}", alert.getEmail(), subject);
            }

            alert.setNotified(true);
            alert.setNotifiedAt(LocalDateTime.now());
            priceAlertRepository.save(alert);
        }
    }

    private PriceAlertDto toDto(PriceAlert a) {
        return new PriceAlertDto(
                a.getId(),
                a.getProduct().getId(),
                a.getProduct().getName(),
                a.getProduct().getPrice(),
                a.getEmail(),
                a.getTargetPrice(),
                a.isNotified(),
                a.getNotifiedAt(),
                a.getCreatedAt()
        );
    }
}
