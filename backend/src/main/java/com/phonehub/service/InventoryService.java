package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.BranchStock;
import com.phonehub.entity.Product;
import com.phonehub.entity.ProductVariant;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.BranchStockRepository;
import com.phonehub.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class InventoryService {

    private final ProductRepository productRepository;
    private final BranchStockRepository branchStockRepository;
    private final ActivityLogService activityLogService;

    public InventoryService(
            ProductRepository productRepository,
            BranchStockRepository branchStockRepository,
            ActivityLogService activityLogService
    ) {
        this.productRepository = productRepository;
        this.branchStockRepository = branchStockRepository;
        this.activityLogService = activityLogService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getInventoryOverview(String type, String stockStatus, String keyword) {
        List<Product> allProducts = productRepository.findAll();
        long totalSkus = allProducts.size();
        long outOfStockCount = allProducts.stream().filter(p -> p.getStock() <= 0).count();
        long lowStockCount = allProducts.stream().filter(p -> p.getStock() > 0 && p.getStock() <= 10).count();
        long totalUnits = allProducts.stream().mapToLong(p -> Math.max(0, p.getStock())).sum();

        String normalizedKeyword = keyword != null ? keyword.trim().toLowerCase(Locale.ROOT) : "";

        List<InventoryItemDto> items = allProducts.stream()
                .filter(p -> {
                    String cat = p.getCategory() != null ? p.getCategory() : "PHONE";
                    if ("PHONE".equalsIgnoreCase(type)) {
                        return "PHONE".equalsIgnoreCase(cat);
                    }
                    if ("ACCESSORY".equalsIgnoreCase(type)) {
                        return !"PHONE".equalsIgnoreCase(cat);
                    }
                    return true;
                })
                .filter(p -> {
                    if ("OUT".equalsIgnoreCase(stockStatus)) return p.getStock() <= 0;
                    if ("LOW".equalsIgnoreCase(stockStatus)) return p.getStock() > 0 && p.getStock() <= 10;
                    if ("OK".equalsIgnoreCase(stockStatus)) return p.getStock() > 10;
                    return true;
                })
                .filter(p -> {
                    if (normalizedKeyword.isEmpty()) return true;
                    return (p.getName() != null && p.getName().toLowerCase(Locale.ROOT).contains(normalizedKeyword))
                            || (p.getBrand() != null && p.getBrand().toLowerCase(Locale.ROOT).contains(normalizedKeyword));
                })
                .sorted(Comparator.comparingInt(Product::getStock).thenComparing(Product::getName))
                .map(this::toInventoryDto)
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("summary", Map.of(
                "totalSkus", totalSkus,
                "outOfStockCount", outOfStockCount,
                "lowStockCount", lowStockCount,
                "totalUnits", totalUnits
        ));
        result.put("items", items);
        return result;
    }

    @Transactional
    public InventoryItemDto updateProductInventory(Long productId, UpdateInventoryRequest req) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với ID: " + productId));

        int oldTotal = product.getStock();
        List<String> changes = new ArrayList<>();

        if (req.getVariants() != null && !req.getVariants().isEmpty()) {
            Map<Long, Integer> updatesById = new HashMap<>();
            for (UpdateInventoryRequest.VariantStockUpdate vu : req.getVariants()) {
                if (vu.getVariantId() != null && vu.getStock() != null) {
                    if (vu.getStock() < 0) {
                        throw new BadRequestException("Số lượng tồn kho biến thể không được âm");
                    }
                    updatesById.put(vu.getVariantId(), vu.getStock());
                }
            }
            for (ProductVariant v : product.getVariants()) {
                if (updatesById.containsKey(v.getId())) {
                    int next = updatesById.get(v.getId());
                    if (v.getStock() != next) {
                        changes.add(v.getColor() + "/" + v.getStorage() + ": " + v.getStock() + " -> " + next);
                        v.setStock(next);
                    }
                }
            }
            int syncedTotal = product.getVariants().stream().mapToInt(ProductVariant::getStock).sum();
            product.setStock(syncedTotal);
        } else if (req.getStock() != null) {
            if (req.getStock() < 0) {
                throw new BadRequestException("Số lượng tồn kho không được âm");
            }
            product.setStock(req.getStock());
            // Keep single-variant product in sync cleanly
            if (product.getVariants() != null && product.getVariants().size() == 1) {
                product.getVariants().get(0).setStock(req.getStock());
            }
        } else {
            throw new BadRequestException("Thiếu dữ liệu tồn kho cần cập nhật");
        }

        Product saved = productRepository.save(product);
        String detail = "Tồn kho tổng: " + oldTotal + " -> " + saved.getStock();
        if (!changes.isEmpty()) {
            detail += " | Biến thể: " + String.join(", ", changes);
        }
        if (req.getNote() != null && !req.getNote().isBlank()) {
            detail += " | Ghi chú: " + req.getNote().trim();
        }
        activityLogService.logCurrent(
                "UPDATE_INVENTORY",
                "INVENTORY",
                String.valueOf(saved.getId()),
                "Cập nhật tồn kho \"" + saved.getName() + "\" (" + oldTotal + " -> " + saved.getStock() + ")",
                detail
        );
        return toInventoryDto(saved);
    }

    @Transactional
    public Map<String, Object> bulkAdjustInventory(BulkInventoryAdjustRequest req) {
        String mode = req.getMode().trim().toUpperCase(Locale.ROOT);
        if (!"SET".equals(mode) && !"ADD".equals(mode)) {
            throw new BadRequestException("Chế độ điều chỉnh phải là SET hoặc ADD");
        }
        if ("SET".equals(mode) && req.getAmount() < 0) {
            throw new BadRequestException("Tồn kho đặt mới không được âm");
        }

        List<Product> products = productRepository.findAllById(req.getProductIds());
        if (products.isEmpty()) {
            throw new ResourceNotFoundException("Không tìm thấy sản phẩm nào trong danh sách chọn");
        }

        List<String> updatedSummaries = new ArrayList<>();
        for (Product p : products) {
            int before = p.getStock();
            int after = "SET".equals(mode)
                    ? req.getAmount()
                    : Math.max(0, before + req.getAmount());
            p.setStock(after);
            if (p.getVariants() != null && p.getVariants().size() == 1) {
                p.getVariants().get(0).setStock(after);
            }
            updatedSummaries.add(p.getName() + " (" + before + "->" + after + ")");
        }
        productRepository.saveAll(products);

        String actionLabel = "SET".equals(mode)
                ? "Đặt tồn kho = " + req.getAmount()
                : "Điều chỉnh tồn kho " + (req.getAmount() >= 0 ? "+" : "") + req.getAmount();
        activityLogService.logCurrent(
                "UPDATE_INVENTORY",
                "INVENTORY",
                "BULK(" + products.size() + ")",
                actionLabel + " cho " + products.size() + " sản phẩm",
                String.join("; ", updatedSummaries) + (req.getNote() != null && !req.getNote().isBlank() ? " | Ghi chú: " + req.getNote().trim() : "")
        );

        return Map.of(
                "affectedCount", products.size(),
                "message", "Đã cập nhật tồn kho cho " + products.size() + " sản phẩm"
        );
    }

    @Transactional(readOnly = true)
    public List<AdminBranchStockDto> getBranchStocks(Long branchId, String keyword) {
        String kw = keyword != null ? keyword.trim().toLowerCase(Locale.ROOT) : "";
        return branchStockRepository.findAllWithBranchAndProduct().stream()
                .filter(bs -> branchId == null || bs.getBranch().getId().equals(branchId))
                .filter(bs -> kw.isEmpty()
                        || bs.getProduct().getName().toLowerCase(Locale.ROOT).contains(kw)
                        || bs.getBranch().getName().toLowerCase(Locale.ROOT).contains(kw))
                .map(this::toBranchStockDto)
                .toList();
    }

    @Transactional
    public AdminBranchStockDto updateBranchStock(Long branchStockId, int quantity) {
        if (quantity < 0) {
            throw new BadRequestException("Tồn kho chi nhánh không được âm");
        }
        BranchStock bs = branchStockRepository.findById(branchStockId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bản ghi tồn kho chi nhánh"));
        int oldQty = bs.getQuantity();
        bs.setQuantity(quantity);
        BranchStock saved = branchStockRepository.save(bs);

        activityLogService.logCurrent(
                "UPDATE_INVENTORY",
                "BRANCH_STOCK",
                String.valueOf(saved.getId()),
                "Cập nhật kho chi nhánh " + saved.getBranch().getName() + " - " + saved.getProduct().getName() + " (" + oldQty + " -> " + quantity + ")",
                null
        );
        return toBranchStockDto(saved);
    }

    private InventoryItemDto toInventoryDto(Product p) {
        List<InventoryItemDto.VariantStockItem> variants = p.getVariants() == null ? List.of() :
                p.getVariants().stream()
                        .map(v -> new InventoryItemDto.VariantStockItem(
                                v.getId(), v.getColor(), v.getColorHex(), v.getStorage(), v.getPrice(), v.getStock()
                        ))
                        .toList();
        return new InventoryItemDto(
                p.getId(),
                p.getName(),
                p.getBrand(),
                p.getCategory() != null ? p.getCategory() : "PHONE",
                p.getThumbnail(),
                p.getPrice(),
                p.getStock(),
                p.getSoldCount() != null ? p.getSoldCount() : 0,
                p.isActive(),
                variants
        );
    }

    private AdminBranchStockDto toBranchStockDto(BranchStock bs) {
        return new AdminBranchStockDto(
                bs.getId(),
                bs.getBranch().getId(),
                bs.getBranch().getName(),
                bs.getBranch().getCity(),
                bs.getProduct().getId(),
                bs.getProduct().getName(),
                bs.getProduct().getBrand(),
                bs.getProduct().getCategory() != null ? bs.getProduct().getCategory() : "PHONE",
                bs.getProduct().getThumbnail(),
                bs.getQuantity()
        );
    }
}
