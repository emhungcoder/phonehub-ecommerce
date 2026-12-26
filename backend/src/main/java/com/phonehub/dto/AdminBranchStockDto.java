package com.phonehub.dto;

public record AdminBranchStockDto(
        Long id,
        Long branchId,
        String branchName,
        String branchCity,
        Long productId,
        String productName,
        String productBrand,
        String productCategory,
        String productThumbnail,
        int quantity
) {}
