package com.phonehub.service;

import com.phonehub.dto.BrandOverviewDto;
import com.phonehub.entity.Product;
import com.phonehub.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductBrandsOverviewTest {

    @Mock private ProductRepository productRepository;
    @Mock private ProductImageService productImageService;
    @Mock private PriceAlertService priceAlertService;

    @Test
    void brandsOverviewGroupsPhoneAndAccessoryBrandsAccurately() {
        ProductService service = new ProductService(productRepository, productImageService, priceAlertService);

        Product iphone = new Product();
        iphone.setBrand("Apple");
        iphone.setCategory("PHONE");
        iphone.setPrice(BigDecimal.valueOf(32_990_000L));
        iphone.setThumbnail("/uploads/products/a.svg");

        Product appleCase = new Product();
        appleCase.setBrand("Apple");
        appleCase.setCategory("CASE");
        appleCase.setPrice(BigDecimal.valueOf(1_190_000L));
        appleCase.setThumbnail("/uploads/products/b.svg");

        Product ankerCharger = new Product();
        ankerCharger.setBrand("Anker");
        ankerCharger.setCategory("CHARGER");
        ankerCharger.setPrice(BigDecimal.valueOf(990_000L));
        ankerCharger.setThumbnail("/uploads/products/c.svg");

        when(productRepository.findAll(any(Specification.class)))
                .thenReturn(List.of(iphone, appleCase, ankerCharger));

        List<BrandOverviewDto> overview = service.getBrandsOverview();

        assertEquals(2, overview.size());

        BrandOverviewDto apple = overview.stream().filter(b -> b.brand().equals("Apple")).findFirst().orElseThrow();
        assertEquals(2, apple.productCount());
        assertTrue(apple.hasPhones());
        assertTrue(apple.hasAccessories());
        assertEquals(BigDecimal.valueOf(1_190_000L), apple.minPrice());

        BrandOverviewDto anker = overview.stream().filter(b -> b.brand().equals("Anker")).findFirst().orElseThrow();
        assertEquals(1, anker.productCount());
        assertFalse(anker.hasPhones());
        assertTrue(anker.hasAccessories());
    }

    @Test
    void featuredProductsSeparatesPhonesAndAccessories() {
        ProductService service = new ProductService(productRepository, productImageService, priceAlertService);

        Product iphone = new Product();
        iphone.setId(1L);
        iphone.setName("iPhone 16 Pro Max");
        iphone.setBrand("Apple");
        iphone.setCategory("PHONE");
        iphone.setPrice(BigDecimal.valueOf(32_990_000L));

        Product charger = new Product();
        charger.setId(2L);
        charger.setName("Anker 65W");
        charger.setBrand("Anker");
        charger.setCategory("CHARGER");
        charger.setPrice(BigDecimal.valueOf(990_000L));

        when(productRepository.findTop8ByActiveTrueAndFeaturedTrueAndCategoryOrderBySoldCountDesc("PHONE"))
                .thenReturn(List.of(iphone));
        when(productRepository.findTop8ByActiveTrueAndFeaturedTrueAndCategoryNotOrderBySoldCountDesc("PHONE"))
                .thenReturn(List.of(charger));

        var phones = service.getFeaturedProducts("PHONE");
        var accessories = service.getFeaturedProducts("ACCESSORY");

        assertEquals(1, phones.size());
        assertEquals("PHONE", phones.get(0).getCategory());
        assertEquals(1, accessories.size());
        assertEquals("CHARGER", accessories.get(0).getCategory());
    }
}
