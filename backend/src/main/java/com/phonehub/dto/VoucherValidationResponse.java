package com.phonehub.dto;

import java.math.BigDecimal;

public record VoucherValidationResponse(
        boolean valid,
        String code,
        String message,
        BigDecimal discountAmount
) {
}
