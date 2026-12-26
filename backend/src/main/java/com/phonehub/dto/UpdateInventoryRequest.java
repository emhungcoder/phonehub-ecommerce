package com.phonehub.dto;

import java.util.List;

public class UpdateInventoryRequest {

    private Integer stock;
    private List<VariantStockUpdate> variants;
    private String note;

    public static class VariantStockUpdate {
        private Long variantId;
        private Integer stock;

        public Long getVariantId() { return variantId; }
        public void setVariantId(Long variantId) { this.variantId = variantId; }

        public Integer getStock() { return stock; }
        public void setStock(Integer stock) { this.stock = stock; }
    }

    public Integer getStock() { return stock; }
    public void setStock(Integer stock) { this.stock = stock; }

    public List<VariantStockUpdate> getVariants() { return variants; }
    public void setVariants(List<VariantStockUpdate> variants) { this.variants = variants; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
