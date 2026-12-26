package com.phonehub.dto;

public record BranchStockDto(
        Long branchId,
        String branchName,
        String city,
        String address,
        String phone,
        String openHours,
        Integer quantity
) {
}
