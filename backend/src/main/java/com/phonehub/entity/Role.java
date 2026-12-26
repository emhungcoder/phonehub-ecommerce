package com.phonehub.entity;

public enum Role {
    ROLE_USER,
    ROLE_STAFF,
    ROLE_SUPER_ADMIN,
    /** Legacy alias kept for backward compatibility with existing DB rows; treated as Super Admin. */
    ROLE_ADMIN;

    public boolean isAdminPortal() {
        return this == ROLE_SUPER_ADMIN || this == ROLE_ADMIN || this == ROLE_STAFF;
    }

    public boolean isSuperAdmin() {
        return this == ROLE_SUPER_ADMIN || this == ROLE_ADMIN;
    }
}
