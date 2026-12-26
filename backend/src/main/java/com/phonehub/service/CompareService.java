package com.phonehub.service;

import com.phonehub.dto.CompareResponse;
import com.phonehub.dto.ProductDto;
import com.phonehub.entity.Product;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class CompareService {

    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?)");

    private final ProductRepository productRepository;
    private final ProductService productService;

    public CompareService(ProductRepository productRepository, ProductService productService) {
        this.productRepository = productRepository;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public CompareResponse compareProducts(List<Long> ids) {
        if (ids == null || ids.size() < 2 || ids.size() > 3) {
            throw new BadRequestException("Vui lòng chọn từ 2 đến 3 sản phẩm để so sánh");
        }

        List<Long> uniqueIds = ids.stream().distinct().toList();
        Map<Long, Product> productMap = new HashMap<>();
        productRepository.findAllById(uniqueIds).forEach(p -> productMap.put(p.getId(), p));

        List<Product> ordered = uniqueIds.stream()
                .map(productMap::get)
                .filter(Objects::nonNull)
                .toList();

        if (ordered.size() < 2) {
            throw new BadRequestException("Không tìm thấy đủ sản phẩm hợp lệ để so sánh");
        }

        List<ProductDto> productDtos = ordered.stream().map(productService::toDto).toList();
        List<CompareResponse.RadarMetric> radar = buildRadarData(ordered);
        List<CompareResponse.CompareSpecRow> specRows = buildSpecRows(ordered);

        return new CompareResponse(productDtos, radar, specRows);
    }

    private List<CompareResponse.RadarMetric> buildRadarData(List<Product> products) {
        Map<Long, Integer> perf = new LinkedHashMap<>();
        Map<Long, Integer> cam = new LinkedHashMap<>();
        Map<Long, Integer> bat = new LinkedHashMap<>();
        Map<Long, Integer> disp = new LinkedHashMap<>();
        Map<Long, Integer> val = new LinkedHashMap<>();

        for (Product p : products) {
            int pScore = scorePerformance(p);
            int cScore = scoreCamera(p);
            int bScore = scoreBattery(p);
            int dScore = scoreDisplay(p);
            int vScore = scoreValue(p, pScore, cScore, bScore, dScore);

            perf.put(p.getId(), pScore);
            cam.put(p.getId(), cScore);
            bat.put(p.getId(), bScore);
            disp.put(p.getId(), dScore);
            val.put(p.getId(), vScore);
        }

        return List.of(
                new CompareResponse.RadarMetric("Hiệu năng", "performance", perf),
                new CompareResponse.RadarMetric("Camera", "camera", cam),
                new CompareResponse.RadarMetric("Pin & Sạc", "battery", bat),
                new CompareResponse.RadarMetric("Màn hình", "display", disp),
                new CompareResponse.RadarMetric("Tầm giá", "value", val)
        );
    }

    private List<CompareResponse.CompareSpecRow> buildSpecRows(List<Product> products) {
        List<CompareResponse.CompareSpecRow> rows = new ArrayList<>();
        rows.add(buildRow("price", "Giá bán", products,
                p -> String.format("%,d₫", p.getPrice().longValue()),
                p -> -p.getPrice().doubleValue())); // lower price wins
        rows.add(buildRow("ram", "RAM", products,
                p -> safe(p.getRam()),
                p -> extractFirstNumber(p.getRam())));
        rows.add(buildRow("storage", "Bộ nhớ mặc định", products,
                p -> safe(p.getStorage()),
                p -> parseStorageGb(p.getStorage())));
        rows.add(buildRow("chipset", "Chip xử lý", products,
                p -> safe(p.getChipset()),
                p -> (double) scorePerformance(p)));
        rows.add(buildRow("screen", "Màn hình", products,
                p -> safe(p.getScreen()),
                p -> (double) scoreDisplay(p)));
        rows.add(buildRow("rearCamera", "Camera sau", products,
                p -> safe(p.getRearCamera()),
                p -> (double) scoreCamera(p)));
        rows.add(buildRow("frontCamera", "Camera trước", products,
                p -> safe(p.getFrontCamera()),
                p -> extractFirstNumber(p.getFrontCamera())));
        rows.add(buildRow("battery", "Pin & Sạc", products,
                p -> safe(p.getBattery()),
                p -> (double) scoreBattery(p)));
        rows.add(buildRow("os", "Hệ điều hành", products,
                p -> safe(p.getOs()),
                null));
        rows.add(buildRow("connectivity", "Kết nối", products,
                p -> safe(p.getConnectivity()),
                null));
        rows.add(buildRow("rating", "Đánh giá người dùng", products,
                p -> String.format("%.1f ★ (%d)", p.getRating() != null ? p.getRating() : 4.8,
                        p.getReviewCount() != null ? p.getReviewCount() : 0),
                p -> p.getRating() != null ? p.getRating() : 0.0));
        return rows;
    }

    private CompareResponse.CompareSpecRow buildRow(
            String key,
            String label,
            List<Product> products,
            Function<Product, String> extractor,
            Function<Product, Double> numericScorer
    ) {
        Map<Long, String> values = new LinkedHashMap<>();
        Set<String> distinctValues = new HashSet<>();
        for (Product p : products) {
            String val = extractor.apply(p);
            values.put(p.getId(), val);
            distinctValues.add(val.trim().toLowerCase(Locale.ROOT));
        }

        boolean different = distinctValues.size() > 1;
        List<Long> winners = new ArrayList<>();
        if (different && numericScorer != null) {
            double best = Double.NEGATIVE_INFINITY;
            for (Product p : products) {
                double score = numericScorer.apply(p);
                if (score > best) {
                    best = score;
                    winners.clear();
                    winners.add(p.getId());
                } else if (Math.abs(score - best) < 0.001) {
                    winners.add(p.getId());
                }
            }
            if (winners.size() == products.size()) {
                winners.clear();
            }
        }
        return new CompareResponse.CompareSpecRow(key, label, values, different, winners);
    }

    private int scorePerformance(Product p) {
        String chip = safe(p.getChipset()).toLowerCase(Locale.ROOT);
        int base = 72;
        if (chip.contains("a18 pro")) base = 98;
        else if (chip.contains("snapdragon 8 gen 3") || chip.contains("dimensity 9300")) base = 95;
        else if (chip.contains("a17 pro")) base = 93;
        else if (chip.contains("snapdragon 8s gen 3")) base = 88;
        else if (chip.contains("7300") || chip.contains("7200")) base = 78;

        double ramGb = extractFirstNumber(p.getRam());
        if (ramGb >= 16) base += 2;
        else if (ramGb >= 12) base += 1;
        return Math.min(100, base);
    }

    private int scoreCamera(Product p) {
        String cam = safe(p.getRearCamera()).toLowerCase(Locale.ROOT);
        int score = 76;
        if (cam.contains("leica") || cam.contains("hasselblad") || cam.contains("zeiss")) score += 16;
        else if (cam.contains("200mp")) score += 15;
        else if (cam.contains("48mp fusion") || cam.contains("tele 5x")) score += 16;
        else if (cam.contains("50mp")) score += 10;

        if (cam.contains("1 inch")) score += 5;
        if (cam.contains("tele") || cam.contains("periscope")) score += 3;
        return Math.min(99, score);
    }

    private int scoreBattery(Product p) {
        String bat = safe(p.getBattery()).toLowerCase(Locale.ROOT);
        double mah = extractFirstNumber(bat);
        int score = 70;
        if (mah >= 5400) score = 95;
        else if (mah >= 5000) score = 90;
        else if (mah >= 4500) score = 86;
        else if (mah >= 4000) score = 80;
        else if (mah > 0) score = 75;

        if (bat.contains("120w") || bat.contains("100w") || bat.contains("90w")) score += 5;
        else if (bat.contains("80w") || bat.contains("45w")) score += 3;
        return Math.min(100, score);
    }

    private int scoreDisplay(Product p) {
        String scr = safe(p.getScreen()).toLowerCase(Locale.ROOT);
        int score = 78;
        if (scr.contains("qhd+") || scr.contains("wqhd+") || scr.contains("super retina")) score += 12;
        else if (scr.contains("1.5k")) score += 8;
        else if (scr.contains("amoled") || scr.contains("oled")) score += 6;

        if (scr.contains("120hz")) score += 5;
        if (scr.contains("6000 nits") || scr.contains("4500 nits") || scr.contains("3000 nits") || scr.contains("2600 nits")) {
            score += 4;
        }
        return Math.min(99, score);
    }

    private int scoreValue(Product p, int perf, int cam, int bat, int disp) {
        double avgSpec = (perf + cam + bat + disp) / 4.0;
        double priceMillions = p.getPrice() != null
                ? p.getPrice().divide(BigDecimal.valueOf(1_000_000L), 2, java.math.RoundingMode.HALF_UP).doubleValue()
                : 20.0;
        // Higher spec per VND + discount bonus yields higher value score
        double value = 100 - (priceMillions * 0.95) + (avgSpec - 80) * 0.7 + (p.getDiscountPercent() != null ? p.getDiscountPercent() * 0.4 : 0);
        return (int) Math.max(62, Math.min(98, Math.round(value)));
    }

    private double extractFirstNumber(String text) {
        if (text == null) return 0;
        Matcher m = NUMBER_PATTERN.matcher(text);
        if (m.find()) {
            try {
                return Double.parseDouble(m.group(1));
            } catch (NumberFormatException ignored) {
                return 0;
            }
        }
        return 0;
    }

    private double parseStorageGb(String storage) {
        if (storage == null) return 0;
        double num = extractFirstNumber(storage);
        return storage.toUpperCase(Locale.ROOT).contains("TB") ? num * 1024 : num;
    }

    private String safe(String s) {
        return (s == null || s.isBlank()) ? "Đang cập nhật" : s;
    }
}
