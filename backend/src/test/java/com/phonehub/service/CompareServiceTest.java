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
        Product p1 = makeProduct(1L, "iPhone 16 Pro Max", "Apple", 32990000L, "8GB", "256GB", "Apple A18 Pro", "4685 mAh, 45W");
        Product p2 = makeProduct(2L, "Xiaomi 14 Ultra", "Xiaomi", 26990000L, "16GB", "512GB", "Snapdragon 8 Gen 3", "5000 mAh, 90W");

        when(productRepository.findAllById(List.of(1L, 2L))).thenReturn(List.of(p1, p2));
        when(productService.toDto(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            ProductDto dto = new ProductDto();
            dto.setId(p.getId());
            dto.setName(p.getName());
            dto.setPrice(p.getPrice());
            return dto;
        });

        CompareResponse res = compareService.compareProducts(List.of(1L, 2L));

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
    void rejectLessThanTwoOrMoreThanThreeProducts() {
        assertThrows(BadRequestException.class, () -> compareService.compareProducts(List.of(1L)));
        assertThrows(BadRequestException.class, () -> compareService.compareProducts(List.of(1L, 2L, 3L, 4L)));
    }

    private Product makeProduct(Long id, String name, String brand, long price, String ram, String storage, String chip, String bat) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setBrand(brand);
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
}
