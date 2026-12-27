package com.phonehub.service;

import com.phonehub.dto.CompareResponse;
import com.phonehub.dto.ProductDto;
import com.phonehub.entity.Product;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompareServiceTest {

    @Mock
    private ProductRepository productRepository;

    @Mock
    private ProductService productService;

    private CompareService compareService;

    @BeforeEach
    void setUp() {
        compareService = new CompareService(productRepository, productService);
    }

    @Test
    void compareTwoProductsProduces5RadarMetricsAndHighlightsWinners() {
        Product p1 = makeProduct(1L, "iPhone 16 Pro Max", "Apple", "PHONE", 32990000L, "8GB", "256GB", "Apple A18 Pro", "4685 mAh, 45W");
        Product p2 = makeProduct(2L, "Xiaomi 14 Ultra", "Xiaomi", "PHONE", 26990000L, "16GB", "512GB", "Snapdragon 8 Gen 3", "5000 mAh, 90W");

        when(productRepository.findAllById(List.of(1L, 2L))).thenReturn(List.of(p1, p2));
        when(productService.toDto(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            ProductDto dto = new ProductDto();
            dto.setId(p.getId());
            dto.setName(p.getName());
            dto.setCategory(p.getCategory());
            dto.setPrice(p.getPrice());
            return dto;
        });

        CompareResponse res = compareService.compareProducts(List.of(1L, 2L));

        assertEquals("PHONE", res.compareType());
        assertEquals("PHONE", res.category());
        assertEquals("Điện thoại", res.categoryLabel());
        assertEquals(2, res.products().size());
        assertEquals(5, res.radarData().size());
        res.radarData().forEach(m -> {
            assertTrue(m.scores().get(1L) >= 0 && m.scores().get(1L) <= 100);
            assertTrue(m.scores().get(2L) >= 0 && m.scores().get(2L) <= 100);
        });

        var ramRow = res.specRows().stream().filter(r -> r.key().equals("ram")).findFirst().orElseThrow();
        assertTrue(ramRow.different());
        assertEquals(List.of(2L), ramRow.winnerIds()); // 16GB > 8GB

        var priceRow = res.specRows().stream().filter(r -> r.key().equals("price")).findFirst().orElseThrow();
        assertEquals(List.of(2L), priceRow.winnerIds()); // Lower price wins
    }

    @Test
    void compareRejectsPhoneWithAccessoryAndDifferentAccessoryTypes() {
        Product phone = makeProduct(1L, "iPhone 16 Pro Max", "Apple", "PHONE", 32990000L, "8GB", "256GB", "Apple A18 Pro", "4685 mAh");
        Product charger = makeAccessory(10L, "Anker 735 GaNPrime 65W", "Anker", "CHARGER", 990000L, "65W GaN • 3 cổng", "PD 3.0 / PPS");
        Product phoneCase = makeAccessory(11L, "Ốp lưng Spigen MagFit", "Spigen", "CASE", 790000L, "Polycarbonate + TPU", "MagSafe");

        when(productRepository.findAllById(List.of(1L, 10L))).thenReturn(List.of(phone, charger));
        BadRequestException exPhoneAcc = assertThrows(BadRequestException.class,
                () -> compareService.compareProducts(List.of(1L, 10L)));
        assertTrue(exPhoneAcc.getMessage().contains("Điện thoại"));

        when(productRepository.findAllById(List.of(10L, 11L))).thenReturn(List.of(charger, phoneCase));
        BadRequestException exDiffAcc = assertThrows(BadRequestException.class,
                () -> compareService.compareProducts(List.of(10L, 11L)));
        assertTrue(exDiffAcc.getMessage().contains("Cục sạc"));
        assertTrue(exDiffAcc.getMessage().contains("Ốp lưng"));
    }

    @Test
    void compareSameCategoryAccessoriesUsesAccessoryRadarAndSpecRows() {
        Product c1 = makeAccessory(10L, "Anker 735 GaNPrime 65W", "Anker", "CHARGER", 990000L, "65W GaN • 3 cổng", "PD 3.0 / PPS");
        Product c2 = makeAccessory(12L, "Ugreen Nexode Pro 100W", "Ugreen", "CHARGER", 1290000L, "100W GaN • 3 cổng", "PD 3.1 / PPS");

        when(productRepository.findAllById(List.of(10L, 12L))).thenReturn(List.of(c1, c2));
        when(productService.toDto(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            ProductDto dto = new ProductDto();
            dto.setId(p.getId());
            dto.setName(p.getName());
            dto.setBrand(p.getBrand());
            dto.setCategory(p.getCategory());
            dto.setPrice(p.getPrice());
            return dto;
        });

        CompareResponse res = compareService.compareProducts(List.of(10L, 12L));

        assertEquals("ACCESSORY", res.compareType());
        assertEquals("CHARGER", res.category());
        assertEquals("Cục sạc", res.categoryLabel());
        assertEquals(5, res.radarData().size());
        res.radarData().forEach(m -> {
            assertTrue(m.scores().get(10L) >= 0 && m.scores().get(10L) <= 100);
            assertTrue(m.scores().get(12L) >= 0 && m.scores().get(12L) <= 100);
        });

        assertTrue(res.specRows().stream().noneMatch(r -> r.key().equals("ram") || r.key().equals("rearCamera")));
        var highlightRow = res.specRows().stream().filter(r -> r.key().equals("highlight")).findFirst().orElseThrow();
        assertEquals(List.of(12L), highlightRow.winnerIds()); // 100W > 65W
        var priceRow = res.specRows().stream().filter(r -> r.key().equals("price")).findFirst().orElseThrow();
        assertEquals(List.of(10L), priceRow.winnerIds()); // 990k < 1290k
    }

    @Test
    void rejectLessThanTwoOrMoreThanThreeProducts() {
        assertThrows(BadRequestException.class, () -> compareService.compareProducts(List.of(1L)));
        assertThrows(BadRequestException.class, () -> compareService.compareProducts(List.of(1L, 2L, 3L, 4L)));
    }

    private Product makeProduct(Long id, String name, String brand, String category, long price, String ram, String storage, String chip, String bat) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setBrand(brand);
        p.setCategory(category);
        p.setPrice(BigDecimal.valueOf(price));
        p.setOriginalPrice(BigDecimal.valueOf(price + 2000000L));
        p.setRam(ram);
        p.setStorage(storage);
        p.setChipset(chip);
        p.setBattery(bat);
        p.setScreen("6.8 inch OLED 120Hz");
        p.setRearCamera("50MP Leica 1 inch");
        p.setFrontCamera("12MP");
        p.setRating(4.9);
        p.setReviewCount(100);
        return p;
    }

    private Product makeAccessory(Long id, String name, String brand, String category, long price, String highlight, String connectivity) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setBrand(brand);
        p.setCategory(category);
        p.setPrice(BigDecimal.valueOf(price));
        p.setOriginalPrice(BigDecimal.valueOf(price + 300000L));
        p.setDiscountPercent(20);
        p.setScreen(highlight);
        p.setConnectivity(connectivity);
        p.setBattery("Bảo hành chính hãng 12 tháng 1 đổi 1");
        p.setRating(4.9);
        p.setReviewCount(180);
        p.setSoldCount(350);
        return p;
    }
}
