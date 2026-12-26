package com.phonehub.config;

import com.phonehub.entity.*;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.ProductRepository;
import com.phonehub.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(
            UserRepository userRepository,
            ProductRepository productRepository,
            OrderRepository orderRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        User admin = seedUser(
                "Quản trị viên PhoneHub",
                "admin@phonehub.vn",
                "Admin@123",
                "0901000999",
                "Tầng 12, Tòa nhà TechTower, Quận 1, TP. Hồ Chí Minh",
                Role.ROLE_ADMIN
        );

        User customer = seedUser(
                "Nguyễn Minh Anh",
                "user@phonehub.vn",
                "User@123",
                "0912345678",
                "128 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh",
                Role.ROLE_USER
        );

        seedUser(
                "Trần Quốc Bảo",
                "baotran@phonehub.vn",
                "User@123",
                "0987654321",
                "45 Lý Thường Kiệt, Quận Hoàn Kiếm, Hà Nội",
                Role.ROLE_USER
        );

        if (productRepository.count() == 0) {
            List<Product> products = List.of(
                    buildPhone(
                            "iPhone 16 Pro Max",
                            "iphone-16-pro-max",
                            "Apple",
                            32990000L, 34990000L, 45, 4.9, 328, 412,
                            "/phones/iphone-16-pro-max-1.svg",
                            List.of("/phones/iphone-16-pro-max-1.svg", "/phones/iphone-16-pro-max-2.svg", "/phones/iphone-16-pro-max-3.svg"),
                            "iPhone 16 Pro Max sở hữu khung Titan Cấp 5 siêu bền, màn hình Super Retina XDR 6.9 inch viền mỏng nhất từng có, chip Apple A18 Pro mạnh mẽ vượt trội và nút Camera Control hoàn toàn mới giúp bắt trọn khoảnh khắc chuyên nghiệp.",
                            "8GB", "256GB",
                            "6.9 inch Super Retina XDR OLED, 120Hz ProMotion, 2000 nits",
                            "Apple A18 Pro 6 nhân (3nm)",
                            "Chính 48MP Fusion + Ultra Wide 48MP + Tele 5x 12MP",
                            "12MP TrueDepth f/1.9, Face ID",
                            "4685 mAh, Sạc nhanh 45W, MagSafe 25W",
                            "iOS 18",
                            "5G, Wi-Fi 7, Bluetooth 5.3, USB-C 3.2, NFC",
                            true, true,
                            List.of(
                                    new String[]{"Titan Sa Mạc", "#C8A98E"},
                                    new String[]{"Titan Tự Nhiên", "#A7A5A0"},
                                    new String[]{"Titan Đen", "#27272A"}
                            ),
                            new String[]{"256GB", "512GB", "1TB"},
                            new long[]{0L, 6000000L, 12000000L}
                    ),
                    buildPhone(
                            "iPhone 15 Pro",
                            "iphone-15-pro",
                            "Apple",
                            24990000L, 28990000L, 32, 4.9, 215, 290,
                            "/phones/iphone-15-pro-1.svg",
                            List.of("/phones/iphone-15-pro-1.svg", "/phones/iphone-15-pro-2.svg", "/phones/iphone-15-pro-3.svg"),
                            "Thiết kế Titan chuẩn hàng không vũ trụ gọn nhẹ trong lòng bàn tay, chip A17 Pro hỗ trợ Ray Tracing phần cứng cho trải nghiệm gaming đỉnh cao cùng hệ thống camera Pro 48MP sắc nét.",
                            "8GB", "128GB",
                            "6.1 inch Super Retina XDR OLED, 120Hz ProMotion",
                            "Apple A17 Pro 6 nhân (3nm)",
                            "Chính 48MP + Ultra Wide 12MP + Tele 3x 12MP",
                            "12MP TrueDepth f/1.9",
                            "3274 mAh, Sạc nhanh 20W, MagSafe 15W",
                            "iOS 18",
                            "5G, Wi-Fi 6E, Bluetooth 5.3, USB-C, NFC",
                            true, false,
                            List.of(
                                    new String[]{"Titan Xanh", "#3B4A5E"},
                                    new String[]{"Titan Tự Nhiên", "#B2ADA5"},
                                    new String[]{"Titan Trắng", "#E5E7EB"}
                            ),
                            new String[]{"128GB", "256GB", "512GB"},
                            new long[]{0L, 3000000L, 8500000L}
                    ),
                    buildPhone(
                            "Samsung Galaxy S24 Ultra",
                            "samsung-galaxy-s24-ultra",
                            "Samsung",
                            27490000L, 33990000L, 38, 4.9, 284, 365,
                            "/phones/samsung-s24-ultra-1.svg",
                            List.of("/phones/samsung-s24-ultra-1.svg", "/phones/samsung-s24-ultra-2.svg", "/phones/samsung-s24-ultra-3.svg"),
                            "Quyền năng Galaxy AI tích hợp sâu, khung viền Titan đẳng cấp, bút S-Pen đi kèm siêu nhạy và camera 200MP zoom quang học 5x bắt trọn từng chi tiết kể cả ban đêm.",
                            "12GB", "256GB",
                            "6.8 inch Dynamic AMOLED 2X QHD+, 120Hz, 2600 nits",
                            "Snapdragon 8 Gen 3 for Galaxy",
                            "Chính 200MP + Tele 50MP 5x + Tele 10MP 3x + Ultra Wide 12MP",
                            "12MP Dual Pixel AF",
                            "5000 mAh, Sạc siêu nhanh 45W, Sạc không dây 15W",
                            "Android 14 (One UI 6.1)",
                            "5G, Wi-Fi 7, Bluetooth 5.3, UWB, NFC",
                            true, true,
                            List.of(
                                    new String[]{"Xám Titan", "#6B7280"},
                                    new String[]{"Tím Titan", "#4C445D"},
                                    new String[]{"Vàng Titan", "#E6D5A7"}
                            ),
                            new String[]{"256GB", "512GB", "1TB"},
                            new long[]{0L, 3500000L, 9500000L}
                    ),
                    buildPhone(
                            "Samsung Galaxy Z Flip6",
                            "samsung-galaxy-z-flip6",
                            "Samsung",
                            23990000L, 28990000L, 24, 4.8, 132, 178,
                            "/phones/samsung-z-flip6-1.svg",
                            List.of("/phones/samsung-z-flip6-1.svg", "/phones/samsung-z-flip6-2.svg", "/phones/samsung-z-flip6-3.svg"),
                            "Biểu tượng thời trang gập gọn thế hệ mới với màn hình ngoài FlexWindow thông minh, bản lề Flex siêu bền kháng nước IP48 và camera 50MP tích hợp Galaxy AI FlexCam tự động căn khung.",
                            "12GB", "256GB",
                            "Chính 6.7 inch Dynamic AMOLED 2X 120Hz + Phụ 3.4 inch",
                            "Snapdragon 8 Gen 3 for Galaxy",
                            "Chính 50MP OIS + Ultra Wide 12MP",
                            "10MP f/2.2",
                            "4000 mAh, Sạc nhanh 25W, Sạc không dây 15W",
                            "Android 14 (One UI 6.1.1)",
                            "5G, Wi-Fi 6E, Bluetooth 5.3, NFC",
                            true, false,
                            List.of(
                                    new String[]{"Xanh Mint", "#A7F3D0"},
                                    new String[]{"Xanh Maya", "#93C5FD"},
                                    new String[]{"Bạc Shadow", "#9CA3AF"}
                            ),
                            new String[]{"256GB", "512GB"},
                            new long[]{0L, 3500000L}
                    ),
                    buildPhone(
                            "Xiaomi 14 Ultra",
                            "xiaomi-14-ultra",
                            "Xiaomi",
                            26990000L, 32990000L, 22, 4.9, 176, 204,
                            "/phones/xiaomi-14-ultra-1.svg",
                            List.of("/phones/xiaomi-14-ultra-1.svg", "/phones/xiaomi-14-ultra-2.svg", "/phones/xiaomi-14-ultra-3.svg"),
                            "Tuyệt tác nhiếp ảnh di động đồng chế tác cùng Leica với cụm 4 camera 50MP cảm biến 1 inch khẩu độ thay đổi vô cấp f/1.63–f/4.0, mang lại chất ảnh điện ảnh đích thực.",
                            "16GB", "512GB",
                            "6.73 inch LTPO AMOLED WQHD+, 120Hz, 3000 nits",
                            "Snapdragon 8 Gen 3 (4nm)",
                            "4 Camera Leica 50MP (Chính 1 inch + Tele 3.2x + Periscope 5x + Ultra Wide)",
                            "32MP quay 4K 60fps",
                            "5000 mAh, Sạc nhanh HyperCharge 90W, Không dây 80W",
                            "Xiaomi HyperOS (Android 14)",
                            "5G, Wi-Fi 7, Bluetooth 5.4, Hồng ngoại, NFC",
                            true, true,
                            List.of(
                                    new String[]{"Đen Da Thực Vật", "#18181B"},
                                    new String[]{"Trắng Sứ", "#F4F4F5"}
                            ),
                            new String[]{"256GB", "512GB", "1TB"},
                            new long[]{-2000000L, 0L, 4000000L}
                    ),
                    buildPhone(
                            "Xiaomi Redmi Note 13 Pro+ 5G",
                            "xiaomi-redmi-note-13-pro-plus",
                            "Xiaomi",
                            8990000L, 10990000L, 65, 4.7, 412, 580,
                            "/phones/xiaomi-redmi-note-13-pro-plus-1.svg",
                            List.of("/phones/xiaomi-redmi-note-13-pro-plus-1.svg", "/phones/xiaomi-redmi-note-13-pro-plus-2.svg", "/phones/xiaomi-redmi-note-13-pro-plus-3.svg"),
                            "Smartphone tầm trung toàn diện nhất phân khúc với màn hình cong AMOLED 1.5K siêu mượt, camera 200MP chống rung OIS, kháng nước IP68 và sạc siêu tốc 120W đầy pin chỉ trong 19 phút.",
                            "8GB", "256GB",
                            "6.67 inch CrystalRes AMOLED cong 1.5K, 120Hz",
                            "MediaTek Dimensity 7200-Ultra (4nm)",
                            "Chính 200MP OIS + Ultra Wide 8MP + Macro 2MP",
                            "16MP f/2.4",
                            "5000 mAh, Sạc siêu nhanh 120W HyperCharge",
                            "Xiaomi HyperOS",
                            "5G, Wi-Fi 6, Bluetooth 5.3, NFC, IP68",
                            false, true,
                            List.of(
                                    new String[]{"Tím Cực Quang", "#C4B5FD"},
                                    new String[]{"Đen Nửa Đêm", "#1F2937"},
                                    new String[]{"Trắng Ánh Trăng", "#F3F4F6"}
                            ),
                            new String[]{"128GB", "256GB", "512GB"},
                            new long[]{-1000000L, 0L, 1800000L}
                    ),
                    buildPhone(
                            "OPPO Find X7 Ultra",
                            "oppo-find-x7-ultra",
                            "OPPO",
                            24490000L, 28990000L, 14, 4.8, 98, 125,
                            "/phones/oppo-find-x7-ultra-1.svg",
                            List.of("/phones/oppo-find-x7-ultra-1.svg", "/phones/oppo-find-x7-ultra-2.svg", "/phones/oppo-find-x7-ultra-3.svg"),
                            "Flagship đầu tiên trên thế giới sở hữu camera tele tiềm vọng kép kết hợp tinh chỉnh màu sắc Hasselblad trứ danh, thiết kế mặt lưng da và kính hai tông màu cực kỳ sang trọng.",
                            "12GB", "256GB",
                            "6.82 inch LTPO AMOLED QHD+, 120Hz, 4500 nits",
                            "Snapdragon 8 Gen 3 (4nm)",
                            "4 Camera Hasselblad 50MP (1 inch + Tele 3x + Tele 6x + Ultra Wide)",
                            "32MP AF",
                            "5000 mAh, Sạc siêu nhanh SuperVOOC 100W, Không dây 50W",
                            "ColorOS 14 (Android 14)",
                            "5G, Wi-Fi 7, Bluetooth 5.4, NFC, IP68",
                            true, false,
                            List.of(
                                    new String[]{"Xanh Đại Dương", "#1E3A5F"},
                                    new String[]{"Nâu Sa Mạc", "#92400E"},
                                    new String[]{"Đen Huyền Bí", "#111827"}
                            ),
                            new String[]{"256GB", "512GB"},
                            new long[]{0L, 3000000L}
                    ),
                    buildPhone(
                            "OPPO Reno12 Pro 5G",
                            "oppo-reno12-pro-5g",
                            "OPPO",
                            16990000L, 18990000L, 40, 4.7, 145, 210,
                            "/phones/oppo-reno12-pro-1.svg",
                            List.of("/phones/oppo-reno12-pro-1.svg", "/phones/oppo-reno12-pro-2.svg", "/phones/oppo-reno12-pro-3.svg"),
                            "Chuyên gia chân dung AI thế hệ mới với mặt lưng gợn sóng 3D độc đáo, công nghệ xóa vật thể AI 2.0, màn hình cong vô cực 4 cạnh siêu mỏng và sạc nhanh 80W SuperVOOC.",
                            "12GB", "512GB",
                            "6.7 inch AMOLED cong 4 cạnh FHD+, 120Hz",
                            "MediaTek Dimensity 7300-Energy 5G",
                            "Chính 50MP OIS + Tele Chân dung 50MP 2x + Ultra Wide 8MP",
                            "50MP AF",
                            "5000 mAh, Sạc nhanh SuperVOOC 80W",
                            "ColorOS 14.1 (Android 14)",
                            "5G, Wi-Fi 6, Bluetooth 5.4, NFC, BeaconLink",
                            false, false,
                            List.of(
                                    new String[]{"Bạc Vũ Trụ", "#CBD5E1"},
                                    new String[]{"Nâu Tinh Vân", "#573B2E"}
                            ),
                            new String[]{"256GB", "512GB"},
                            new long[]{-1500000L, 0L}
                    ),
                    buildPhone(
                            "Realme GT 6",
                            "realme-gt-6",
                            "Realme",
                            13990000L, 16990000L, 28, 4.8, 164, 245,
                            "/phones/realme-gt-6-1.svg",
                            List.of("/phones/realme-gt-6-1.svg", "/phones/realme-gt-6-2.svg", "/phones/realme-gt-6-3.svg"),
                            "Flagship Killer đích thực với màn hình độ sáng kỷ lục 6000 nits, hiệu năng Snapdragon 8s Gen 3 cực bốc, hệ thống tản nhiệt buồng hơi kép Iceberg và sạc siêu tốc 120W.",
                            "12GB", "256GB",
                            "6.78 inch LTPO AMOLED 1.5K, 120Hz, 6000 nits",
                            "Snapdragon 8s Gen 3 (4nm)",
                            "Chính 50MP Sony LYT-808 OIS + Tele 50MP + Ultra Wide 8MP",
                            "32MP Sony IMX615",
                            "5500 mAh, Sạc siêu nhanh SuperVOOC 120W",
                            "Realme UI 5.0 (Android 14)",
                            "5G, Wi-Fi 6, Bluetooth 5.4, NFC",
                            true, true,
                            List.of(
                                    new String[]{"Xanh Bạc Gương", "#0F766E"},
                                    new String[]{"Bạc Băng Giá", "#94A3B8"}
                            ),
                            new String[]{"256GB", "512GB"},
                            new long[]{0L, 2000000L}
                    ),
                    buildPhone(
                            "Vivo X100 Pro",
                            "vivo-x100-pro",
                            "Vivo",
                            22990000L, 25990000L, 11, 4.9, 118, 152,
                            "/phones/vivo-x100-pro-1.svg",
                            List.of("/phones/vivo-x100-pro-1.svg", "/phones/vivo-x100-pro-2.svg", "/phones/vivo-x100-pro-3.svg"),
                            "Ống kính ZEISS APO siêu tele đầu tiên đạt chuẩn trên smartphone, chip hình ảnh V3 chuyên biệt cho chân dung xóa phông điện ảnh và viên pin BlueVolt 5400mAh bền bỉ suốt ngày dài.",
                            "16GB", "512GB",
                            "6.78 inch LTPO AMOLED 1.5K, 120Hz, 3000 nits",
                            "MediaTek Dimensity 9300 (4nm)",
                            "3 Camera ZEISS 50MP (1 inch + APO Tele 4.3x + Ultra Wide)",
                            "32MP f/2.0",
                            "5400 mAh, Sạc nhanh FlashCharge 100W, Không dây 50W",
                            "Funtouch OS 14 (Android 14)",
                            "5G, Wi-Fi 7, Bluetooth 5.4, NFC, IP68",
                            true, false,
                            List.of(
                                    new String[]{"Xanh Tinh Cầu", "#2563EB"},
                                    new String[]{"Đen Thiên Thạch", "#1E293B"}
                            ),
                            new String[]{"256GB", "512GB"},
                            new long[]{-2000000L, 0L}
                    )
            );

            List<Product> savedProducts = productRepository.saveAll(products);
            log.info("Seeded {} flagship smartphones into database.", savedProducts.size());

            seedSampleOrders(customer, savedProducts);
        }

        log.info("PhoneHub seed ready. Admin: {} | User: {}", admin.getEmail(), customer.getEmail());
    }

    private User seedUser(String fullName, String email, String rawPassword, String phone, String address, Role role) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            User user = new User(
                    fullName,
                    email,
                    passwordEncoder.encode(rawPassword),
                    phone,
                    address,
                    role
            );
            return userRepository.save(user);
        });
    }

    private Product buildPhone(
            String name, String slug, String brand,
            long basePrice, long baseOriginalPrice, int totalStock,
            double rating, int reviewCount, int soldCount,
            String thumbnail, List<String> images, String description,
            String ram, String defaultStorage, String screen, String chipset,
            String rearCamera, String frontCamera, String battery, String os, String connectivity,
            boolean featured, boolean flashSale,
            List<String[]> colors, String[] storages, long[] priceDeltas
    ) {
        Product p = new Product();
        p.setName(name);
        p.setSlug(slug);
        p.setBrand(brand);
        p.setPrice(BigDecimal.valueOf(basePrice));
        p.setOriginalPrice(BigDecimal.valueOf(baseOriginalPrice));
        p.setStock(totalStock);
        p.setRating(rating);
        p.setReviewCount(reviewCount);
        p.setSoldCount(soldCount);
        p.setThumbnail(thumbnail);
        p.setImages(images);
        p.setDescription(description);
        p.setRam(ram);
        p.setStorage(defaultStorage);
        p.setScreen(screen);
        p.setChipset(chipset);
        p.setRearCamera(rearCamera);
        p.setFrontCamera(frontCamera);
        p.setBattery(battery);
        p.setOs(os);
        p.setConnectivity(connectivity);
        p.setFeatured(featured);
        p.setFlashSale(flashSale);
        p.setActive(true);
        p.recalculateDiscount();

        int perVariantStock = Math.max(4, totalStock / Math.max(1, colors.size() * storages.length));
        for (String[] colorInfo : colors) {
            for (int i = 0; i < storages.length; i++) {
                long delta = i < priceDeltas.length ? priceDeltas[i] : 0L;
                BigDecimal vPrice = BigDecimal.valueOf(basePrice + delta);
                BigDecimal vOriginal = BigDecimal.valueOf(baseOriginalPrice + delta);
                p.addVariant(new ProductVariant(
                        colorInfo[0],
                        colorInfo[1],
                        storages[i],
                        vPrice,
                        vOriginal,
                        perVariantStock
                ));
            }
        }
        return p;
    }

    private void seedSampleOrders(User customer, List<Product> products) {
        if (orderRepository.count() > 0 || products.size() < 4) {
            return;
        }

        // Order 1: Completed VNPay order
        Order order1 = new Order();
        order1.setOrderCode("PH-20261220-8421");
        order1.setUser(customer);
        order1.setShippingName(customer.getFullName());
        order1.setShippingPhone(customer.getPhone());
        order1.setShippingAddress(customer.getAddress());
        order1.setNote("Giao giờ hành chính, gọi trước 15 phút");
        order1.setPaymentMethod(PaymentMethod.VNPAY_MOCK);
        order1.setPaid(true);
        order1.setPaymentTransactionCode("VNP202612208421");
        order1.setStatus(OrderStatus.COMPLETED);

        Product p1 = products.get(0);
        OrderItem item1 = createOrderItem(p1, "Titan Sa Mạc", "256GB", p1.getPrice(), 1);
        order1.addItem(item1);
        order1.setSubtotal(item1.getLineTotal());
        order1.setShippingFee(BigDecimal.ZERO);
        order1.setTotalAmount(item1.getLineTotal());

        // Order 2: Shipping COD order
        Order order2 = new Order();
        order2.setOrderCode("PH-20261224-5109");
        order2.setUser(customer);
        order2.setShippingName(customer.getFullName());
        order2.setShippingPhone(customer.getPhone());
        order2.setShippingAddress(customer.getAddress());
        order2.setNote("Kiểm tra nguyên seal trước khi thanh toán");
        order2.setPaymentMethod(PaymentMethod.COD);
        order2.setPaid(false);
        order2.setStatus(OrderStatus.SHIPPING);

        Product p2 = products.get(2);
        OrderItem item2 = createOrderItem(p2, "Xám Titan", "256GB", p2.getPrice(), 1);
        order2.addItem(item2);
        order2.setSubtotal(item2.getLineTotal());
        order2.setShippingFee(BigDecimal.ZERO);
        order2.setTotalAmount(item2.getLineTotal());

        // Order 3: Pending order
        Order order3 = new Order();
        order3.setOrderCode("PH-20261226-3092");
        order3.setUser(customer);
        order3.setShippingName(customer.getFullName());
        order3.setShippingPhone(customer.getPhone());
        order3.setShippingAddress(customer.getAddress());
        order3.setPaymentMethod(PaymentMethod.COD);
        order3.setPaid(false);
        order3.setStatus(OrderStatus.PENDING);

        Product p3 = products.get(5);
        OrderItem item3 = createOrderItem(p3, "Tím Cực Quang", "256GB", p3.getPrice(), 2);
        order3.addItem(item3);
        order3.setSubtotal(item3.getLineTotal());
        order3.setShippingFee(BigDecimal.ZERO);
        order3.setTotalAmount(item3.getLineTotal());

        orderRepository.saveAll(List.of(order1, order2, order3));
        log.info("Seeded 3 sample orders into database.");
    }

    private OrderItem createOrderItem(Product product, String color, String storage, BigDecimal price, int qty) {
        OrderItem item = new OrderItem();
        item.setProductId(product.getId());
        item.setProductName(product.getName());
        item.setProductThumbnail(product.getThumbnail());
        item.setColor(color);
        item.setStorage(storage);
        item.setUnitPrice(price);
        item.setQuantity(qty);
        item.setLineTotal(price.multiply(BigDecimal.valueOf(qty)));
        return item;
    }
}
