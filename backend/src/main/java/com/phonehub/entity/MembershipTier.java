package com.phonehub.entity;

import java.math.BigDecimal;

public enum MembershipTier {
    MEMBER("Thành viên", 0, BigDecimal.ZERO),
    SILVER("Bạc", 1, BigDecimal.valueOf(5_000_000L)),
    GOLD("Vàng", 2, BigDecimal.valueOf(15_000_000L)),
    DIAMOND("Kim Cương", 3, BigDecimal.valueOf(50_000_000L));

    private final String displayName;
    private final int level;
    private final BigDecimal threshold;

    MembershipTier(String displayName, int level, BigDecimal threshold) {
        this.displayName = displayName;
        this.level = level;
        this.threshold = threshold;
    }

    public String getDisplayName() { return displayName; }
    public int getLevel() { return level; }
    public BigDecimal getThreshold() { return threshold; }

    public static MembershipTier resolveFromSpent(BigDecimal totalSpent) {
        if (totalSpent == null) return MEMBER;
        if (totalSpent.compareTo(DIAMOND.threshold) >= 0) return DIAMOND;
        if (totalSpent.compareTo(GOLD.threshold) >= 0) return GOLD;
        if (totalSpent.compareTo(SILVER.threshold) >= 0) return SILVER;
        return MEMBER;
    }
}
