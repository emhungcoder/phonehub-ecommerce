package com.phonehub.config;

import com.phonehub.entity.*;
import com.phonehub.repository.*;
import com.phonehub.service.ImageSeedService;
import com.phonehub.service.WarrantyService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Random;

/**
 * Seed dữ liệu mẫu cho các module nâng cao (Chi nhánh, Tồn kho chi nhánh, Phụ kiện Combo,
 * Lịch sử giá 30 ngày, Voucher, Hạng thành viên & Bảo hành điện tử IMEI).
 * Chạy sau DataInitializer để tương thích cả DB mới lẫn DB đã tồn tại.
 */
@Component
@Order(2)
public class AdvancedDataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdvancedDataInitializer.class);

    private final ProductRepository productRepository;
    private final BranchRepository branchRepository;
    private final BranchStockRepository branchStockRepository;
    private final AccessoryRepository accessoryRepository;
    private final VoucherRepository voucherRepository;
    private final PriceHistoryRepository priceHistoryRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final CannedResponseRepository cannedResponseRepository;
    private final ActivityLogRepository activityLogRepository;
    private final BrandRepository brandRepository;
    private final WarrantyService warrantyService;
    private final ImageSeedService imageSeedService;
    private final JdbcTemplate jdbcTemplate;

    public AdvancedDataInitializer(
            ProductRepository productRepository,
            BranchRepository branchRepository,
            BranchStockRepository branchStockRepository,
            AccessoryRepository accessoryRepository,
            VoucherRepository voucherRepository,
            PriceHistoryRepository priceHistoryRepository,
            OrderRepository orderRepository,
            UserRepository userRepository,
            CannedResponseRepository cannedResponseRepository,
            ActivityLogRepository activityLogRepository,
            BrandRepository brandRepository,
            WarrantyService warrantyService,
            ImageSeedService imageSeedService,
            JdbcTemplate jdbcTemplate
    ) {
        this.productRepository = productRepository;
        this.branchRepository = branchRepository;
        this.branchStockRepository = branchStockRepository;
        this.accessoryRepository = accessoryRepository;
        this.voucherRepository = voucherRepository;
        this.priceHistoryRepository = priceHistoryRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.cannedResponseRepository = cannedResponseRepository;
        this.activityLogRepository = activityLogRepository;
        this.brandRepository = brandRepository;
        this.warrantyService = warrantyService;
        this.imageSeedService = imageSeedService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        backfillNullUpgradeColumns();
        seedBrands();
        seedStandaloneAccessoryProducts();
        seedBranchesAndStocks();
        seedAccessories();
        seedVouchers();
        seedPriceHistories();
        seedCannedResponses();
        seedInitialActivityLogs();
        backfillCompletedOrdersAndLoyalty();
    }

    /**
     * Khởi tạo giá trị mặc định cho các cột mới thêm (như @Version, điểm thành viên, chiết khấu)
     * trên những bản ghi đã tồn tại từ trước trong MySQL để tránh lỗi Hibernate 6 version = null.
     */
    private void backfillNullUpgradeColumns() {
        List<String> statements = List.of(
                "UPDATE products SET version = 0 WHERE version IS NULL",
                "UPDATE products SET category = 'PHONE' WHERE category IS NULL OR category = ''",
                "UPDATE product_variants SET version = 0 WHERE version IS NULL",
                "UPDATE users SET loyalty_points = 0 WHERE loyalty_points IS NULL",
                "UPDATE users SET total_spent = 0 WHERE total_spent IS NULL",
                "UPDATE users SET membership_tier = 'MEMBER' WHERE membership_tier IS NULL OR (membership_tier = 'SILVER' AND (total_spent IS NULL OR total_spent < 5000000))",
                "UPDATE vouchers SET min_tier = 'MEMBER' WHERE code = 'WELCOME500K' AND min_tier = 'SILVER'",
                "UPDATE users SET enabled = true WHERE enabled IS NULL",
                "UPDATE users SET email_verified = true WHERE email_verified IS NULL",
                "UPDATE orders SET version = 0 WHERE version IS NULL",
                "UPDATE orders SET refund_status = 'NONE' WHERE refund_status IS NULL OR refund_status = ''",
                "UPDATE orders SET refund_amount = 0 WHERE refund_amount IS NULL",
                "UPDATE orders SET voucher_discount = 0 WHERE voucher_discount IS NULL",
                "UPDATE orders SET points_used = 0 WHERE points_used IS NULL",
                "UPDATE orders SET points_discount = 0 WHERE points_discount IS NULL",
                "UPDATE orders SET points_earned = 0 WHERE points_earned IS NULL",
                "UPDATE orders SET combo_discount = 0 WHERE combo_discount IS NULL",
                "UPDATE order_items SET item_type = 'PHONE' WHERE item_type IS NULL",
                "UPDATE order_items oi JOIN products p ON oi.product_id = p.id SET oi.item_type = 'PRODUCT_ACCESSORY' WHERE oi.item_type = 'PHONE' AND p.category IS NOT NULL AND UPPER(p.category) <> 'PHONE'",
                "DELETE dw FROM device_warranties dw JOIN products p ON dw.product_id = p.id WHERE p.category IS NOT NULL AND UPPER(p.category) <> 'PHONE'",
                "UPDATE chat_messages SET read_by_customer = false WHERE read_by_customer IS NULL AND sender_role = 'ADMIN'",
                "UPDATE chat_messages SET read_by_customer = true WHERE read_by_customer IS NULL"
        );
        for (String sql : statements) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception ignored) {
                // Ignore if table/column does not exist yet
            }
        }
    }

    private void seedBrands() {
        List<Brand> defaults = List.of(
                new Brand("Apple", "apple", Brand.BrandType.BOTH, "Hệ sinh thái iPhone Titan & Phụ kiện MagSafe chính hãng", 1),
                new Brand("Samsung", "samsung", Brand.BrandType.BOTH, "Galaxy AI Flagship, dòng gập Z & Sạc siêu nhanh 45W", 2),
                new Brand("Xiaomi", "xiaomi", Brand.BrandType.BOTH, "Nhiếp ảnh Leica, cấu hình bốc & sạc nhanh HyperCharge", 3),
                new Brand("OPPO", "oppo", Brand.BrandType.PHONE, "Chuyên gia chân dung AI & sạc nhanh SuperVOOC", 4),
                new Brand("Realme", "realme", Brand.BrandType.PHONE, "Flagship Killer hiệu năng vượt trội tầm giá", 5),
                new Brand("Vivo", "vivo", Brand.BrandType.PHONE, "Ống kính ZEISS APO tele & thiết kế mỏng nhẹ", 6),
                new Brand("OnePlus", "oneplus", Brand.BrandType.PHONE, "Mượt mà OxygenOS & sạc siêu tốc", 7),
                new Brand("Anker", "anker", Brand.BrandType.ACCESSORY, "Củ sạc GaNPrime, pin dự phòng Qi2 & cáp bền bỉ chuẩn Mỹ", 8),
                new Brand("Baseus", "baseus", Brand.BrandType.ACCESSORY, "Pin dự phòng 65W, cáp bọc dù 100W & tai nghe chống ồn ANC", 9),
                new Brand("Ugreen", "ugreen", Brand.BrandType.ACCESSORY, "Củ sạc Nexode Pro 100W & pin dự phòng 130W màn TFT", 10),
                new Brand("Spigen", "spigen", Brand.BrandType.ACCESSORY, "Ốp lưng chống sốc chuẩn quân đội Mỹ & vòng hít MagFit", 11),
                new Brand("Belkin", "belkin", Brand.BrandType.ACCESSORY, "Kính cường lực UltraGlass 2 & phụ kiện chứng nhận Apple MFi", 12)
        );
        int inserted = 0;
        for (Brand b : defaults) {
            if (!brandRepository.existsByNameIgnoreCase(b.getName())) {
                brandRepository.save(b);
                inserted++;
            }
        }
        if (inserted > 0) {
            log.info("Seeded {} managed brands (phones & accessories).", inserted);
        }
    }

    /**
     * Seed 12 sản phẩm Phụ kiện chính hãng (Ốp lưng, Cục sạc, Dây sạc, Pin dự phòng, Kính cường lực, Tai nghe)
     * từ các hãng phụ kiện nổi tiếng (Anker, Baseus, Ugreen, Spigen, Belkin, Apple, Samsung) vào thẳng bảng products.
     */
    private void seedStandaloneAccessoryProducts() {
        List<Product> candidates = List.of(
                buildAccessoryProduct("Ốp lưng Spigen Ultra Hybrid MagFit", "spigen-ultra-hybrid-magfit", "Spigen", "CASE",
                        790000L, 990000L, 65, 4.9, 142, 310, true, false,
                        "Ốp lưng trong suốt chống sốc công nghệ Air Cushion chuẩn quân đội Mỹ, tích hợp vòng nam châm MagFit hít chặt mọi phụ kiện MagSafe.",
                        "Polycarbonate + TPU cao cấp", "MagSafe / Qi2", "Trong suốt", "#CBD5E1"),
                buildAccessoryProduct("Ốp lưng Apple Clear Case MagSafe", "apple-clear-case-magsafe", "Apple", "CASE",
                        1190000L, 1390000L, 48, 4.9, 208, 420, false, false,
                        "Ốp lưng chính hãng Apple mỏng nhẹ, phủ lớp chống trầy xước và hạn chế ố vàng cả bên trong lẫn bên ngoài.",
                        "Polycarbonate trong suốt", "MagSafe chính hãng", "Trong suốt", "#E2E8F0"),
                buildAccessoryProduct("Củ sạc nhanh Anker 735 GaNPrime 65W", "anker-735-ganprime-65w", "Anker", "CHARGER",
                        990000L, 1290000L, 55, 4.9, 265, 510, true, true,
                        "Công nghệ GaNPrime siêu nhỏ gọn với 3 cổng (2 USB-C + 1 USB-A), sạc đồng thời điện thoại, tablet và laptop tối đa 65W cùng ActiveShield 2.0.",
                        "65W GaN II • 3 cổng", "PD 3.0 / PPS / QC", "Đen nhám", "#1E293B"),
                buildAccessoryProduct("Củ sạc Ugreen Nexode Pro 100W GaN", "ugreen-nexode-pro-100w", "Ugreen", "CHARGER",
                        1290000L, 1590000L, 40, 4.8, 118, 230, false, false,
                        "Củ sạc công suất lớn 100W với chip GaNInfinity thế hệ mới, kích thước gọn hơn 45% giúp sạc đầy MacBook Pro và smartphone siêu tốc.",
                        "100W GaN • 3 cổng", "PD 3.1 / PPS / UFCS", "Xám Space", "#475569"),
                buildAccessoryProduct("Củ sạc siêu nhanh Samsung 45W PD", "samsung-45w-pd-charger", "Samsung", "CHARGER",
                        850000L, 1090000L, 70, 4.8, 194, 460, false, true,
                        "Củ sạc Super Fast Charging 2.0 chính hãng Samsung đi kèm cáp USB-C 5A dài 1.8m, sạc 50% pin Galaxy S24 Ultra chỉ trong 20 phút.",
                        "45W Super Fast 2.0", "USB-C PD 3.0 / PPS", "Đen", "#0F172A"),
                buildAccessoryProduct("Cáp sạc nhanh Anker PowerLine III Flow 100W", "anker-powerline-iii-100w", "Anker", "CABLE",
                        350000L, 450000L, 120, 4.9, 312, 740, false, false,
                        "Dây sạc bọc silicone mềm mại chống rối tuyệt đối, chịu lực uốn cong lên tới 25.000 lần và hỗ trợ sạc nhanh Power Delivery 100W.",
                        "USB-C to C • 100W • 1.8m", "Silicone chống rối", "Xanh Băng", "#38BDF8"),
                buildAccessoryProduct("Cáp sạc Baseus Crystal Shine 100W 2m", "baseus-crystal-shine-100w", "Baseus", "CABLE",
                        240000L, 320000L, 150, 4.8, 286, 820, false, true,
                        "Dây cáp bọc dù mật độ cao chống đứt gãy, đầu hợp kim nhôm sang trọng, hỗ trợ sạc nhanh 100W và truyền dữ liệu ổn định 480Mbps.",
                        "USB-C to C • 100W • 2m", "Dây dù chống đứt", "Đen Kim Loại", "#18181B"),
                buildAccessoryProduct("Pin dự phòng Anker MagGo 10.000mAh Qi2 15W", "anker-maggo-10000-qi2", "Anker", "POWER_BANK",
                        1590000L, 1890000L, 36, 4.9, 175, 295, true, true,
                        "Pin dự phòng không dây chuẩn Qi2 15W hít từ tính siêu chắc, có màn hình LCD hiển thị % pin & thời gian sạc cùng chân đế gập tiện lợi.",
                        "10.000mAh • Qi2 15W + 27W C", "Màn hình LCD • Chân đế", "Xanh Navy", "#1D4ED8"),
                buildAccessoryProduct("Pin dự phòng Baseus Bipow Pro 20.000mAh 65W", "baseus-bipow-pro-20000-65w", "Baseus", "POWER_BANK",
                        1090000L, 1390000L, 52, 4.8, 224, 480, true, false,
                        "Dung lượng khủng 20.000mAh kèm công suất ra 65W sạc được cả laptop và điện thoại, màn hình LED kỹ thuật số báo dung lượng chính xác.",
                        "20.000mAh • 65W PD", "3 cổng ra • Màn LED", "Đen", "#18181B"),
                buildAccessoryProduct("Pin dự phòng Ugreen Nexode 20.000mAh 130W", "ugreen-nexode-20000-130w", "Ugreen", "POWER_BANK",
                        1890000L, 2290000L, 28, 4.9, 94, 165, false, false,
                        "Pin dự phòng flagship 130W với màn hình TFT màu thông minh hiển thị công suất từng cổng theo thời gian thực, sạc đồng thời 3 thiết bị.",
                        "20.000mAh • 130W Max", "Màn TFT thông minh", "Xám Titan", "#334155"),
                buildAccessoryProduct("Kính cường lực Belkin UltraGlass 2 Chống nhìn trộm", "belkin-ultraglass-2-privacy", "Belkin", "SCREEN_PROTECTOR",
                        690000L, 890000L, 90, 4.8, 138, 350, false, false,
                        "Kính cường lực hai lớp siêu cứng đạt chuẩn chống va đập gấp 2 lần kính thường, lọc chống nhìn trộm góc 28° bảo vệ riêng tư tuyệt đối.",
                        "Độ cứng 9H • Mỏng 0.29mm", "Chống nhìn trộm 28°", "Trong suốt", "#0F172A"),
                buildAccessoryProduct("Tai nghe Bluetooth Baseus Bowie M2s ANC", "baseus-bowie-m2s-anc", "Baseus", "AUDIO",
                        790000L, 1090000L, 60, 4.8, 210, 520, true, true,
                        "Tai nghe True Wireless chống ồn chủ động ANC -48dB, âm thanh không gian 3D Spatial Audio, Bluetooth 5.3 độ trễ thấp và pin 30 giờ.",
                        "ANC -48dB • Pin 30 giờ", "Bluetooth 5.3 • Sạc nhanh", "Trắng Sứ", "#F1F5F9")
        );

        int inserted = 0;
        for (Product acc : candidates) {
            if (!productRepository.existsBySlug(acc.getSlug())) {
                imageSeedService.attachSeedImages(acc);
                productRepository.save(acc);
                inserted++;
            }
        }
        if (inserted > 0) {
            log.info("Seeded {} standalone accessory products across 6 categories and accessory brands.", inserted);
        }
    }

    private Product buildAccessoryProduct(
            String name, String slug, String brand, String category,
            long price, long originalPrice, int stock, double rating, int reviews, int sold,
            boolean featured, boolean flashSale, String description,
            String highlightSpec, String featureSpec, String colorName, String colorHex
    ) {
        Product p = new Product();
        p.setName(name);
        p.setSlug(slug);
        p.setBrand(brand);
        p.setCategory(category);
        p.setPrice(BigDecimal.valueOf(price));
        p.setOriginalPrice(BigDecimal.valueOf(originalPrice));
        p.setStock(stock);
        p.setRating(rating);
        p.setReviewCount(reviews);
        p.setSoldCount(sold);
        p.setDescription(description);
        p.setScreen(highlightSpec);
        p.setConnectivity(featureSpec);
        p.setBattery("Bảo hành chính hãng 12 tháng 1 đổi 1");
        p.setFeatured(featured);
        p.setFlashSale(flashSale);
        p.setActive(true);
        p.recalculateDiscount();
        p.addVariant(new ProductVariant(colorName, colorHex, "Tiêu chuẩn",
                BigDecimal.valueOf(price), BigDecimal.valueOf(originalPrice), stock));
        return p;
    }

    private void seedBranchesAndStocks() {
        List<Branch> branches;
        if (branchRepository.count() == 0) {
            branches = branchRepository.saveAll(List.of(
                    new Branch("PhoneHub Flagship Quận 1", "TP. Hồ Chí Minh", "128 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM", "028 3822 6868", "08:00 - 22:00"),
                    new Branch("PhoneHub Thủ Đức Center", "TP. Hồ Chí Minh", "216 Võ Văn Ngân, TP. Thủ Đức, TP.HCM", "028 3720 8899", "08:30 - 21:30"),
                    new Branch("PhoneHub Hoàn Kiếm", "Hà Nội", "45 Lý Thường Kiệt, Q. Hoàn Kiếm, Hà Nội", "024 3936 6868", "08:00 - 21:30"),
                    new Branch("PhoneHub Hải Châu", "Đà Nẵng", "88 Nguyễn Văn Linh, Q. Hải Châu, Đà Nẵng", "0236 365 6868", "08:30 - 21:00")
            ));
            log.info("Seeded {} PhoneHub showroom branches.", branches.size());
        } else {
            branches = branchRepository.findAll();
        }

        List<Product> products = productRepository.findAll();
        Random rnd = new Random(42);
        for (Product product : products) {
            for (Branch branch : branches) {
                if (branchStockRepository.findByBranchIdAndProductId(branch.getId(), product.getId()).isEmpty()) {
                    int qty = 2 + rnd.nextInt(10);
                    branchStockRepository.save(new BranchStock(branch, product, qty));
                }
            }
        }
    }

    private void seedAccessories() {
        if (accessoryRepository.count() > 0) return;
        accessoryRepository.saveAll(List.of(
                new Accessory("Ốp lưng MagSafe Trong Suốt Chính Hãng Apple", "CASE", "Apple", BigDecimal.valueOf(1290000L), 60, "Chống ố vàng, vòng nam châm MagSafe hít cực chắc."),
                new Accessory("Củ sạc nhanh Apple 35W Dual USB-C", "CHARGER", "Apple", BigDecimal.valueOf(1490000L), 45, "Sạc nhanh 2 thiết bị cùng lúc, chuẩn PD chính hãng."),
                new Accessory("Củ sạc siêu nhanh Samsung 45W PD Super Fast", "CHARGER", "Samsung", BigDecimal.valueOf(990000L), 55, "Hỗ trợ Super Fast Charging 2.0 kèm cáp 5A."),
                new Accessory("Ốp lưng chống sốc Samsung Rugged Gadget", "CASE", "Samsung", BigDecimal.valueOf(890000L), 50, "Chuẩn chống sốc quân đội, tích hợp chân đế tiện lợi."),
                new Accessory("Kính cường lực 9H Chống Nhìn Trộm Full Viền", "SCREEN_PROTECTOR", "ALL", BigDecimal.valueOf(390000L), 120, "Chống trầy xước 9H, bảo vệ riêng tư góc nhìn 28°."),
                new Accessory("Cáp sạc nhanh USB-C to C 100W Bọc Dù 2m", "CABLE", "ALL", BigDecimal.valueOf(290000L), 100, "Truyền tải công suất tới 100W, đầu hợp kim chống gãy.")
        ));
        log.info("Seeded 6 compatible accessories for 15% combo deals.");
    }

    private void seedVouchers() {
        if (voucherRepository.count() > 0) return;

        Voucher v1 = new Voucher();
        v1.setCode("WELCOME500K");
        v1.setDescription("Giảm ngay 500.000₫ cho đơn hàng từ 8.000.000₫ (Mọi thành viên)");
        v1.setDiscountType(Voucher.DiscountType.FIXED);
        v1.setDiscountValue(BigDecimal.valueOf(500000L));
        v1.setMinOrderAmount(BigDecimal.valueOf(8000000L));
        v1.setMinTier(MembershipTier.MEMBER);
        v1.setUsageLimit(500);
        v1.setExpiresAt(LocalDateTime.now().plusMonths(6));

        Voucher v2 = new Voucher();
        v2.setCode("GOLD10");
        v2.setDescription("Giảm 10% (tối đa 1.500.000₫) cho thành viên hạng Vàng trở lên");
        v2.setDiscountType(Voucher.DiscountType.PERCENT);
        v2.setDiscountValue(BigDecimal.valueOf(10));
        v2.setMinOrderAmount(BigDecimal.valueOf(12000000L));
        v2.setMaxDiscountAmount(BigDecimal.valueOf(1500000L));
        v2.setMinTier(MembershipTier.GOLD);
        v2.setUsageLimit(200);
        v2.setExpiresAt(LocalDateTime.now().plusMonths(6));

        Voucher v3 = new Voucher();
        v3.setCode("DIAMOND2M");
        v3.setDescription("Đặc quyền Kim Cương: Giảm thẳng 2.000.000₫ cho đơn từ 20.000.000₫");
        v3.setDiscountType(Voucher.DiscountType.FIXED);
        v3.setDiscountValue(BigDecimal.valueOf(2000000L));
        v3.setMinOrderAmount(BigDecimal.valueOf(20000000L));
        v3.setMinTier(MembershipTier.DIAMOND);
        v3.setUsageLimit(100);
        v3.setExpiresAt(LocalDateTime.now().plusMonths(6));

        voucherRepository.saveAll(List.of(v1, v2, v3));
        log.info("Seeded 3 membership vouchers (WELCOME500K, GOLD10, DIAMOND2M).");
    }

    private void seedPriceHistories() {
        List<Product> products = productRepository.findAll();
        int seededCount = 0;
        LocalDateTime now = LocalDateTime.now();

        for (Product p : products) {
            if (priceHistoryRepository.existsByProductId(p.getId())) continue;

            BigDecimal current = p.getPrice();
            BigDecimal orig = p.getOriginalPrice() != null ? p.getOriginalPrice() : current;
            BigDecimal diff = orig.subtract(current).max(BigDecimal.valueOf(500_000L));

            // 7 data points spanning the last 30 days leading smoothly to current price
            long[] dayOffsets = {30, 25, 20, 15, 10, 5, 0};
            double[] factors = {1.0, 0.85, 0.9, 0.65, 0.45, 0.25, 0.0};

            for (int i = 0; i < dayOffsets.length; i++) {
                long extra = Math.round(diff.doubleValue() * factors[i] / 10000.0) * 10000L;
                BigDecimal histPrice = current.add(BigDecimal.valueOf(extra));
                priceHistoryRepository.save(new PriceHistory(p, histPrice, orig, now.minusDays(dayOffsets[i])));
            }
            seededCount++;
        }
        if (seededCount > 0) {
            log.info("Seeded 30-day price history charts for {} products.", seededCount);
        }
    }

    private void seedCannedResponses() {
        if (cannedResponseRepository.count() > 0) return;

        List<CannedResponse> defaults = List.of(
                buildCanned("Chào khách hàng", "/chao", "Chào hỏi",
                        "Xin chào anh/chị! Em là nhân viên tư vấn PhoneHub. Anh/chị đang quan tâm dòng máy hay phụ kiện nào để em kiểm tra giá tốt nhất và tồn kho ngay ạ?", 1),
                buildCanned("Kiểm tra tồn kho & màu", "/tonkho", "Tồn kho",
                        "Sản phẩm anh/chị quan tâm hiện đang còn sẵn hàng mới 100% nguyên seal tại showroom Quận 1 và Hoàn Kiếm. Anh/chị muốn đặt giao nhanh 2h hay giữ hàng 24h tại chi nhánh ạ?", 2),
                buildCanned("Chính sách trả góp 0%", "/tragop", "Thanh toán",
                        "PhoneHub hỗ trợ trả góp 0% lãi suất qua thẻ tín dụng kỳ hạn 3 - 6 - 12 tháng, duyệt hồ sơ nhanh trong 5 phút và không thu phí ẩn ạ.", 3),
                buildCanned("Bảo hành điện tử IMEI", "/baohanh", "Bảo hành",
                        "Tất cả máy bán ra đều kích hoạt bảo hành điện tử chính hãng 12 tháng theo IMEI và hỗ trợ 1 đổi 1 trong 30 ngày đầu nếu có lỗi nhà sản xuất ạ.", 4),
                buildCanned("Gợi ý combo phụ kiện -15%", "/phukien", "Phụ kiện",
                        "Khi mua kèm ốp lưng, kính cường lực hoặc củ sạc nhanh GaN (Anker/Baseus/Ugreen), anh/chị sẽ được giảm thêm 15% trực tiếp trên đơn hàng ạ.", 5),
                buildCanned("Xác nhận giao nhanh", "/giaohang", "Vận chuyển",
                        "Đơn hàng của anh/chị đã được xác nhận và đang bàn giao đơn vị vận chuyển. Nội thành giao nhanh 2-4h, ngoại thành 1-3 ngày và được kiểm tra hàng trước khi thanh toán ạ.", 6)
        );
        cannedResponseRepository.saveAll(defaults);
        log.info("Seeded {} canned responses for Admin/Staff chat.", defaults.size());
    }

    private CannedResponse buildCanned(String title, String shortcut, String category, String content, int sortOrder) {
        CannedResponse c = new CannedResponse();
        c.setTitle(title);
        c.setShortcut(shortcut);
        c.setCategory(category);
        c.setContent(content);
        c.setSortOrder(sortOrder);
        c.setActive(true);
        return c;
    }

    private void seedInitialActivityLogs() {
        if (activityLogRepository.count() > 0) return;
        AdminActivityLog log1 = new AdminActivityLog();
        log1.setActorEmail("admin@phonehub.vn");
        log1.setActorName("Super Admin PhoneHub");
        log1.setActorRole("ROLE_SUPER_ADMIN");
        log1.setAction("SYSTEM_INIT");
        log1.setTargetType("PRODUCT");
        log1.setTargetId("ALL");
        log1.setSummary("Khởi tạo danh mục Điện thoại & Phụ kiện chuẩn hóa");
        log1.setDetails("Đồng bộ sản phẩm flagship, phụ kiện chính hãng và tồn kho 4 chi nhánh.");

        AdminActivityLog log2 = new AdminActivityLog();
        log2.setActorEmail("staff@phonehub.vn");
        log2.setActorName("Lê Thu Hà (Staff)");
        log2.setActorRole("ROLE_STAFF");
        log2.setAction("UPDATE_ORDER_STATUS");
        log2.setTargetType("ORDER");
        log2.setTargetId("PH-20261224-5109");
        log2.setSummary("Chuyển trạng thái đơn PH-20261224-5109 sang Đang giao hàng");
        log2.setDetails("Đã bàn giao đối tác vận chuyển nội thành TP.HCM.");

        activityLogRepository.saveAll(List.of(log1, log2));
    }

    private void backfillCompletedOrdersAndLoyalty() {
        // Ensure demo customer has GOLD tier + points ready to test checkout & vouchers
        userRepository.findByEmail("user@phonehub.vn").ifPresent(u -> {
            if (u.getLoyaltyPoints() == null || u.getLoyaltyPoints() == 0) {
                u.setLoyaltyPoints(320);
                u.setTotalSpent(BigDecimal.valueOf(32990000L));
                u.setMembershipTier(MembershipTier.GOLD);
                userRepository.save(u);
            }
        });

        // Auto-activate 12-month IMEI warranties for any existing COMPLETED orders
        List<com.phonehub.entity.Order> allOrders = orderRepository.findAll();
        for (com.phonehub.entity.Order o : allOrders) {
            if (o.getStatus() == OrderStatus.COMPLETED) {
                if (o.getCompletedAt() == null) {
                    o.setCompletedAt(o.getCreatedAt() != null ? o.getCreatedAt().plusDays(2) : LocalDateTime.now());
                    orderRepository.save(o);
                }
                warrantyService.activateWarrantyForOrder(o);
            }
        }
    }
}
