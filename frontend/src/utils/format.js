const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';
export const BACKEND_ORIGIN = API_URL.replace(/\/api\/?$/, '');

/**
 * Chuyển đổi đường dẫn ảnh trả về từ Backend (vd: /uploads/products/abc.webp)
 * thành URL hoàn chỉnh để trình duyệt tải từ server tĩnh.
 */
export function resolveImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${BACKEND_ORIGIN}${trimmed}`;
  return `${BACKEND_ORIGIN}/${trimmed}`;
}

export function formatVND(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '0₫';
  }
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(amount))) + '₫';
}

export function formatDateTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const ORDER_STATUS_MAP = {
  PENDING: {
    label: 'Chờ xác nhận',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    dotClass: 'bg-amber-500',
  },
  SHIPPING: {
    label: 'Đang giao',
    badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200',
    dotClass: 'bg-blue-500',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
    dotClass: 'bg-rose-500',
  },
};

export const PAYMENT_METHOD_MAP = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  VNPAY_MOCK: 'VNPay QR (Giả lập)',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
};

export const CATEGORY_MAP = {
  PHONE: { label: 'Điện thoại', shortLabel: 'Điện thoại' },
  ACCESSORY: { label: 'Tất cả Phụ kiện', shortLabel: 'Phụ kiện' },
  CASE: { label: 'Ốp lưng', shortLabel: 'Ốp lưng' },
  CHARGER: { label: 'Cục sạc', shortLabel: 'Cục sạc' },
  CABLE: { label: 'Dây sạc', shortLabel: 'Dây sạc' },
  POWER_BANK: { label: 'Pin dự phòng', shortLabel: 'Pin dự phòng' },
  SCREEN_PROTECTOR: { label: 'Kính cường lực', shortLabel: 'Cường lực' },
  AUDIO: { label: 'Tai nghe', shortLabel: 'Tai nghe' },
};

export const ACCESSORY_CATEGORIES = [
  { key: 'CASE', label: 'Ốp lưng', desc: 'MagSafe, chống sốc' },
  { key: 'CHARGER', label: 'Cục sạc nhanh', desc: 'GaN 45W - 100W PD' },
  { key: 'CABLE', label: 'Dây sạc', desc: 'Cáp USB-C 100W siêu bền' },
  { key: 'POWER_BANK', label: 'Pin dự phòng', desc: 'Qi2, 20.000mAh sạc nhanh' },
  { key: 'SCREEN_PROTECTOR', label: 'Kính cường lực', desc: '9H chống nhìn trộm' },
  { key: 'AUDIO', label: 'Tai nghe', desc: 'True Wireless chống ồn ANC' },
];

export const BRAND_STYLES = {
  Apple: { tagline: 'iPhone & Phụ kiện chính hãng VN/A', accent: 'from-slate-800 to-slate-950' },
  Samsung: { tagline: 'Galaxy AI Flagship & Sạc siêu nhanh', accent: 'from-blue-600 to-indigo-700' },
  Xiaomi: { tagline: 'Camera Leica đỉnh cao', accent: 'from-orange-500 to-amber-600' },
  OPPO: { tagline: 'Chuyên gia chân dung AI', accent: 'from-emerald-500 to-teal-600' },
  Realme: { tagline: 'Hiệu năng bứt phá', accent: 'from-yellow-500 to-orange-500' },
  Vivo: { tagline: 'Ống kính ZEISS chuẩn pro', accent: 'from-sky-500 to-blue-600' },
  Anker: { tagline: 'Sạc nhanh GaN & Pin dự phòng số 1 Mỹ', accent: 'from-sky-600 to-blue-700' },
  Baseus: { tagline: 'Phụ kiện sạc, cáp, pin & tai nghe thời trang', accent: 'from-amber-500 to-orange-600' },
  Ugreen: { tagline: 'Củ sạc GaN & Pin công suất lớn 100W-130W', accent: 'from-emerald-600 to-green-700' },
  Spigen: { tagline: 'Ốp lưng chống sốc chuẩn quân đội Mỹ', accent: 'from-slate-700 to-zinc-900' },
  Belkin: { tagline: 'Kính cường lực & phụ kiện cao cấp đạt chuẩn Apple', accent: 'from-indigo-600 to-violet-700' },
};

export const BRANDS_LIST = [
  { name: 'Apple', ...BRAND_STYLES.Apple },
  { name: 'Samsung', ...BRAND_STYLES.Samsung },
  { name: 'Xiaomi', ...BRAND_STYLES.Xiaomi },
  { name: 'OPPO', ...BRAND_STYLES.OPPO },
  { name: 'Realme', ...BRAND_STYLES.Realme },
  { name: 'Vivo', ...BRAND_STYLES.Vivo },
];

export function getApiErrorMessage(err, fallback = 'Đã xảy ra lỗi, vui lòng thử lại') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ERR_NETWORK') {
    return 'Không thể kết nối đến máy chủ Backend (http://localhost:8080). Hãy chắc chắn Spring Boot đang chạy.';
  }
  return fallback;
}
