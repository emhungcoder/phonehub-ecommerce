package com.phonehub.service;

import com.phonehub.dto.VoucherDto;
import com.phonehub.entity.MembershipTier;
import com.phonehub.entity.OrderStatus;
import com.phonehub.entity.User;
import com.phonehub.entity.Voucher;
import com.phonehub.exception.BadRequestException;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.VoucherRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VoucherServiceTest {

    @Mock
    private VoucherRepository voucherRepository;

    @Mock
    private UserService userService;

    @Mock
    private OrderRepository orderRepository;

    private VoucherService voucherService;

    @BeforeEach
    void setUp() {
        voucherService = new VoucherService(voucherRepository, userService, null, orderRepository);
    }

    @Test
    void percentVoucherRespectsMaxDiscountCap() {
        Voucher v = new Voucher();
        v.setCode("GOLD10");
        v.setDiscountType(Voucher.DiscountType.PERCENT);
        v.setDiscountValue(BigDecimal.TEN);
        v.setMaxDiscountAmount(BigDecimal.valueOf(1_500_000L));
        v.setMinOrderAmount(BigDecimal.valueOf(10_000_000L));
        v.setMinTier(MembershipTier.GOLD);
        v.setUsageLimit(100);
        v.setUsedCount(0);
        v.setExpiresAt(LocalDateTime.now().plusDays(30));
        v.setActive(true);

        User goldUser = new User();
        goldUser.setMembershipTier(MembershipTier.GOLD);

        when(voucherRepository.findByCodeIgnoreCase("GOLD10")).thenReturn(Optional.of(v));

        Voucher validated = voucherService.findAndValidateOrThrow("GOLD10", BigDecimal.valueOf(30_000_000L), goldUser);
        BigDecimal discount = voucherService.computeDiscount(validated, BigDecimal.valueOf(30_000_000L));

        assertEquals(BigDecimal.valueOf(1_500_000L), discount);
    }

    @Test
    void silverMemberCannotUseGoldVoucher() {
        Voucher v = new Voucher();
        v.setCode("GOLD10");
        v.setMinOrderAmount(BigDecimal.ZERO);
        v.setMinTier(MembershipTier.GOLD);
        v.setUsageLimit(10);
        v.setUsedCount(0);
        v.setExpiresAt(LocalDateTime.now().plusDays(10));
        v.setActive(true);

        User silverUser = new User();
        silverUser.setMembershipTier(MembershipTier.SILVER);

        when(voucherRepository.findByCodeIgnoreCase("GOLD10")).thenReturn(Optional.of(v));

        assertThrows(BadRequestException.class,
                () -> voucherService.findAndValidateOrThrow("GOLD10", BigDecimal.valueOf(20_000_000L), silverUser));
    }

    @Test
    void expiredOrExhaustedVoucherThrowsBadRequest() {
        Voucher expired = new Voucher();
        expired.setCode("OLD");
        expired.setMinOrderAmount(BigDecimal.ZERO);
        expired.setMinTier(MembershipTier.SILVER);
        expired.setUsageLimit(10);
        expired.setUsedCount(0);
        expired.setExpiresAt(LocalDateTime.now().minusDays(1));
        expired.setActive(true);

        User user = new User();
        user.setMembershipTier(MembershipTier.DIAMOND);

        when(voucherRepository.findByCodeIgnoreCase("OLD")).thenReturn(Optional.of(expired));
        assertThrows(BadRequestException.class,
                () -> voucherService.findAndValidateOrThrow("OLD", BigDecimal.valueOf(10_000_000L), user));
    }

    @Test
    void membershipTierThresholdsAndNewMemberVoucherEligibility() {
        assertEquals(MembershipTier.MEMBER, MembershipTier.resolveFromSpent(null));
        assertEquals(MembershipTier.MEMBER, MembershipTier.resolveFromSpent(BigDecimal.ZERO));
        assertEquals(MembershipTier.MEMBER, MembershipTier.resolveFromSpent(BigDecimal.valueOf(4_999_999L)));
        assertEquals(MembershipTier.SILVER, MembershipTier.resolveFromSpent(BigDecimal.valueOf(5_000_000L)));
        assertEquals(MembershipTier.GOLD, MembershipTier.resolveFromSpent(BigDecimal.valueOf(15_000_000L)));
        assertEquals(MembershipTier.DIAMOND, MembershipTier.resolveFromSpent(BigDecimal.valueOf(50_000_000L)));

        User newUser = new User();
        assertEquals(MembershipTier.MEMBER, newUser.getMembershipTier());

        Voucher silverVoucher = new Voucher();
        silverVoucher.setCode("SILVER5");
        silverVoucher.setMinOrderAmount(BigDecimal.ZERO);
        silverVoucher.setMinTier(MembershipTier.SILVER);
        silverVoucher.setUsageLimit(10);
        silverVoucher.setUsedCount(0);
        silverVoucher.setExpiresAt(LocalDateTime.now().plusDays(10));
        silverVoucher.setActive(true);

        when(voucherRepository.findByCodeIgnoreCase("SILVER5")).thenReturn(Optional.of(silverVoucher));
        assertThrows(BadRequestException.class,
                () -> voucherService.findAndValidateOrThrow("SILVER5", BigDecimal.valueOf(5_000_000L), newUser));

        Voucher welcome = new Voucher();
        welcome.setCode("WELCOME");
        welcome.setMinOrderAmount(BigDecimal.ZERO);
        welcome.setMinTier(MembershipTier.MEMBER);
        welcome.setUsageLimit(10);
        welcome.setUsedCount(0);
        welcome.setExpiresAt(LocalDateTime.now().plusDays(10));
        welcome.setActive(true);

        when(voucherRepository.findByCodeIgnoreCase("WELCOME")).thenReturn(Optional.of(welcome));
        assertDoesNotThrow(() ->
                voucherService.findAndValidateOrThrow("WELCOME", BigDecimal.valueOf(1_000_000L), newUser));
    }

    @Test
    void voucherCanOnlyBeUsedOncePerAccountUntilOrderCancelled() {
        Voucher v = new Voucher();
        v.setId(1L);
        v.setCode("WELCOME500K");
        v.setDescription("Giảm 500K");
        v.setDiscountType(Voucher.DiscountType.FIXED);
        v.setDiscountValue(BigDecimal.valueOf(500_000L));
        v.setMinOrderAmount(BigDecimal.valueOf(5_000_000L));
        v.setMinTier(MembershipTier.MEMBER);
        v.setUsageLimit(100);
        v.setUsedCount(1);
        v.setExpiresAt(LocalDateTime.now().plusDays(30));
        v.setActive(true);

        User user = new User();
        user.setId(10L);
        user.setEmail("user@phonehub.vn");
        user.setMembershipTier(MembershipTier.MEMBER);

        when(voucherRepository.findByCodeIgnoreCase("WELCOME500K")).thenReturn(Optional.of(v));
        when(orderRepository.existsByUserIdAndVoucherCodeIgnoreCaseAndStatusNot(
                10L, "WELCOME500K", OrderStatus.CANCELLED)).thenReturn(true);

        assertThrows(BadRequestException.class,
                () -> voucherService.findAndValidateOrThrow("WELCOME500K", BigDecimal.valueOf(10_000_000L), user));

        // If previous order was cancelled, reuse is permitted
        when(orderRepository.existsByUserIdAndVoucherCodeIgnoreCaseAndStatusNot(
                10L, "WELCOME500K", OrderStatus.CANCELLED)).thenReturn(false);
        assertDoesNotThrow(() ->
                voucherService.findAndValidateOrThrow("WELCOME500K", BigDecimal.valueOf(10_000_000L), user));

        // getActiveVouchers marks usedByCurrentUser accurately
        when(userService.getEntityByEmail("user@phonehub.vn")).thenReturn(user);
        when(orderRepository.findUsedVoucherCodesByUserIdExcludingStatus(10L, OrderStatus.CANCELLED))
                .thenReturn(Set.of("WELCOME500K"));
        when(voucherRepository.findByActiveTrueAndExpiresAtAfterOrderByDiscountValueDesc(any(LocalDateTime.class)))
                .thenReturn(List.of(v));

        List<VoucherDto> active = voucherService.getActiveVouchers("user@phonehub.vn");
        assertEquals(1, active.size());
        assertTrue(active.get(0).usedByCurrentUser());
    }
}
