package com.phonehub.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.phonehub.entity.DeviceWarranty;
import com.phonehub.entity.Order;
import com.phonehub.entity.OrderItem;
import com.phonehub.repository.DeviceWarrantyRepository;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class InvoicePdfService {

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private final DeviceWarrantyRepository warrantyRepository;

    public InvoicePdfService(DeviceWarrantyRepository warrantyRepository) {
        this.warrantyRepository = warrantyRepository;
    }

    public byte[] generateInvoicePdf(Order order) {
        List<DeviceWarranty> warranties = warrantyRepository.findByOrderIdOrderByIdAsc(order.getId());

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 40, 40);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, new Color(37, 99, 235));
            Font subtitleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, new Color(15, 23, 42));
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 10, new Color(51, 65, 85));
            Font boldFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, new Color(15, 23, 42));
            Font smallFont = FontFactory.getFont(FontFactory.HELVETICA, 9, new Color(100, 116, 139));

            // Header
            Paragraph brand = new Paragraph("PHONEHUB AUTHORIZED STORE", titleFont);
            doc.add(brand);
            doc.add(new Paragraph(ascii("HOA DON GIA TRI GIA TANG (VAT) & PHIEU BAO HANH DIEN TU"), subtitleFont));
            doc.add(new Paragraph("128 Nguyen Hue, Quan 1, TP. Ho Chi Minh | Hotline: 1900 6868 | MST: 0318886868", smallFont));
            doc.add(new Paragraph(" "));

            // Order & Customer info table
            PdfPTable infoTable = new PdfPTable(2);
            infoTable.setWidthPercentage(100);
            infoTable.setSpacingAfter(14f);

            PdfPCell left = new PdfPCell();
            left.setBorderColor(new Color(226, 232, 240));
            left.setPadding(8f);
            left.addElement(new Paragraph("Ma don hang: " + order.getOrderCode(), boldFont));
            left.addElement(new Paragraph("Ngay dat: " + (order.getCreatedAt() != null ? order.getCreatedAt().format(FMT) : ""), bodyFont));
            left.addElement(new Paragraph("Trang thai: " + order.getStatus().name(), bodyFont));
            left.addElement(new Paragraph("Thanh toan: " + order.getPaymentMethod().name() + (order.isPaid() ? " (DA THANH TOAN)" : " (CHUA THANH TOAN)"), bodyFont));

            PdfPCell right = new PdfPCell();
            right.setBorderColor(new Color(226, 232, 240));
            right.setPadding(8f);
            right.addElement(new Paragraph("Khach hang: " + ascii(order.getShippingName()), boldFont));
            right.addElement(new Paragraph("So dien thoai: " + order.getShippingPhone(), bodyFont));
            right.addElement(new Paragraph("Dia chi: " + ascii(order.getShippingAddress()), bodyFont));
            if (order.getUser() != null) {
                right.addElement(new Paragraph("Email: " + order.getUser().getEmail(), bodyFont));
            }

            infoTable.addCell(left);
            infoTable.addCell(right);
            doc.add(infoTable);

            // Items Table
            PdfPTable itemsTable = new PdfPTable(new float[]{4.2f, 2.0f, 1.0f, 1.8f, 2.0f});
            itemsTable.setWidthPercentage(100);
            itemsTable.setSpacingAfter(12f);

            String[] headers = {"San pham", "Phien ban", "SL", "Don gia", "Thanh tien"};
            for (String h : headers) {
                PdfPCell cell = new PdfPCell(new Phrase(h, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Color.WHITE)));
                cell.setBackgroundColor(new Color(37, 99, 235));
                cell.setPadding(7f);
                itemsTable.addCell(cell);
            }

            for (OrderItem item : order.getItems()) {
                String variantText = (item.getColor() != null ? ascii(item.getColor()) : "")
                        + (item.getStorage() != null ? " / " + item.getStorage() : "");
                if ("ACCESSORY".equalsIgnoreCase(item.getItemType())) {
                    variantText = "Phu kien Combo (-15%)";
                }
                addRowCell(itemsTable, ascii(item.getProductName()), bodyFont, Element.ALIGN_LEFT);
                addRowCell(itemsTable, variantText.isBlank() ? "-" : variantText, smallFont, Element.ALIGN_LEFT);
                addRowCell(itemsTable, String.valueOf(item.getQuantity()), bodyFont, Element.ALIGN_CENTER);
                addRowCell(itemsTable, formatMoney(item.getUnitPrice()), bodyFont, Element.ALIGN_RIGHT);
                addRowCell(itemsTable, formatMoney(item.getLineTotal()), boldFont, Element.ALIGN_RIGHT);
            }
            doc.add(itemsTable);

            // IMEI Warranty Section
            if (!warranties.isEmpty()) {
                doc.add(new Paragraph("MA IMEI & BAO HANH DIEN TU 12 THANG", subtitleFont));
                PdfPTable imeiTable = new PdfPTable(new float[]{3.5f, 3.0f, 2.5f, 2.5f});
                imeiTable.setWidthPercentage(100);
                imeiTable.setSpacingBefore(6f);
                imeiTable.setSpacingAfter(12f);

                for (String h : new String[]{"Thiet bi", "So IMEI", "Ngay kich hoat", "Han bao hanh"}) {
                    PdfPCell c = new PdfPCell(new Phrase(h, boldFont));
                    c.setBackgroundColor(new Color(239, 246, 255));
                    c.setPadding(6f);
                    imeiTable.addCell(c);
                }
                for (DeviceWarranty w : warranties) {
                    addRowCell(imeiTable, ascii(w.getProductName()), bodyFont, Element.ALIGN_LEFT);
                    addRowCell(imeiTable, w.getImei(), boldFont, Element.ALIGN_LEFT);
                    addRowCell(imeiTable, w.getActivatedAt().format(FMT), smallFont, Element.ALIGN_CENTER);
                    addRowCell(imeiTable, w.getExpiresAt().format(FMT), smallFont, Element.ALIGN_CENTER);
                }
                doc.add(imeiTable);
            }

            // Totals & VAT Breakdown
            BigDecimal total = order.getTotalAmount();
            BigDecimal netBeforeVat = total.multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(110), 0, RoundingMode.HALF_UP);
            BigDecimal vatAmount = total.subtract(netBeforeVat);

            PdfPTable sumTable = new PdfPTable(new float[]{3.5f, 2.0f});
            sumTable.setWidthPercentage(55);
            sumTable.setHorizontalAlignment(Element.ALIGN_RIGHT);

            addSummaryRow(sumTable, "Tam tinh:", formatMoney(order.getSubtotal()), bodyFont);
            addSummaryRow(sumTable, "Phi van chuyen:", formatMoney(order.getShippingFee()), bodyFont);
            if (order.getComboDiscount() != null && order.getComboDiscount().compareTo(BigDecimal.ZERO) > 0) {
                addSummaryRow(sumTable, "Giam Combo phu kien (15%):", "-" + formatMoney(order.getComboDiscount()), bodyFont);
            }
            if (order.getVoucherDiscount() != null && order.getVoucherDiscount().compareTo(BigDecimal.ZERO) > 0) {
                addSummaryRow(sumTable, "Ma giam gia (" + order.getVoucherCode() + "):", "-" + formatMoney(order.getVoucherDiscount()), bodyFont);
            }
            if (order.getPointsDiscount() != null && order.getPointsDiscount().compareTo(BigDecimal.ZERO) > 0) {
                addSummaryRow(sumTable, "Diem thanh vien (" + order.getPointsUsed() + " diem):", "-" + formatMoney(order.getPointsDiscount()), bodyFont);
            }
            addSummaryRow(sumTable, "Gia tri truoc VAT:", formatMoney(netBeforeVat), smallFont);
            addSummaryRow(sumTable, "Thue VAT (10% da bao gom):", formatMoney(vatAmount), smallFont);
            addSummaryRow(sumTable, "TONG THANH TOAN:", formatMoney(total), FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, new Color(239, 68, 68)));

            doc.add(sumTable);
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Cam on quy khach da mua sam tai PhoneHub! Tra cuu bao hanh truc tuyen bang ma IMEI tai /warranty.", smallFont));

            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Không thể tạo file hóa đơn PDF: " + e.getMessage(), e);
        }
    }

    private void addRowCell(PdfPTable table, String text, Font font, int align) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setHorizontalAlignment(align);
        cell.setPadding(6f);
        cell.setBorderColor(new Color(226, 232, 240));
        table.addCell(cell);
    }

    private void addSummaryRow(PdfPTable table, String label, String value, Font font) {
        PdfPCell c1 = new PdfPCell(new Phrase(label, font));
        c1.setBorder(Rectangle.NO_BORDER);
        c1.setPadding(4f);
        PdfPCell c2 = new PdfPCell(new Phrase(value, font));
        c2.setBorder(Rectangle.NO_BORDER);
        c2.setHorizontalAlignment(Element.ALIGN_RIGHT);
        c2.setPadding(4f);
        table.addCell(c1);
        table.addCell(c2);
    }

    private String formatMoney(BigDecimal amount) {
        long val = amount != null ? amount.longValue() : 0L;
        return String.format("%,d VND", val);
    }

    private String ascii(String input) {
        if (input == null) return "";
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D');
        return normalized.replaceAll("[^\\x20-\\x7E]", "");
    }
}
