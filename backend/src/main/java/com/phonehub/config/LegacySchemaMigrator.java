package com.phonehub.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * Migration schema chạy NGAY khi DataSource sẵn sàng, TRƯỚC khi Hibernate cập nhật schema.
 *
 * Phiên bản cũ lưu ảnh bằng @ElementCollection: bảng product_images(product_id, image_url) không có khóa chính.
 * Phiên bản mới dùng entity ProductImage (id, url, color, is_thumbnail, sort_order) trên cùng tên bảng.
 * -> Đổi tên bảng cũ thành legacy_product_images để Hibernate tạo bảng mới; dữ liệu cũ được
 *    {@link com.phonehub.service.ImageSeedService#migrateLegacyImages()} chuyển đổi sau khi khởi động.
 */
@Component
public class LegacySchemaMigrator implements BeanPostProcessor {

    private static final Logger log = LoggerFactory.getLogger(LegacySchemaMigrator.class);
    private volatile boolean done = false;

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) {
        if (!done && bean instanceof DataSource dataSource) {
            done = true;
            migrate(dataSource);
        }
        return bean;
    }

    private void migrate(DataSource dataSource) {
        try (Connection conn = dataSource.getConnection()) {
            if (tableExists(conn, "product_images") && !columnExists(conn, "product_images", "id")) {
                if (tableExists(conn, "legacy_product_images")) {
                    log.warn("Đã tồn tại legacy_product_images, bỏ qua đổi tên bảng product_images cũ.");
                    return;
                }
                try (Statement st = conn.createStatement()) {
                    st.execute("RENAME TABLE product_images TO legacy_product_images");
                }
                log.info("Migrated legacy table product_images -> legacy_product_images");
            }
        } catch (Exception e) {
            // Không chặn ứng dụng: nếu không kết nối được DB, Hibernate sẽ báo lỗi rõ ràng ngay sau đó.
            log.warn("Bỏ qua migration bảng ảnh cũ: {}", e.getMessage());
        }
    }

    static boolean tableExists(Connection conn, String table) throws Exception {
        try (PreparedStatement ps = conn.prepareStatement(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?")) {
            ps.setString(1, table);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() && rs.getInt(1) > 0;
            }
        }
    }

    static boolean columnExists(Connection conn, String table, String column) throws Exception {
        try (PreparedStatement ps = conn.prepareStatement(
                "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?")) {
            ps.setString(1, table);
            ps.setString(2, column);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() && rs.getInt(1) > 0;
            }
        }
    }
}
