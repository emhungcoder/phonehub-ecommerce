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

export const BRANDS_LIST = [
  { name: 'Apple', tagline: 'iPhone chính hãng VN/A', accent: 'from-slate-800 to-slate-950' },
  { name: 'Samsung', tagline: 'Galaxy AI Flagship', accent: 'from-blue-600 to-indigo-700' },
  { name: 'Xiaomi', tagline: 'Camera Leica đỉnh cao', accent: 'from-orange-500 to-amber-600' },
  { name: 'OPPO', tagline: 'Chuyên gia chân dung AI', accent: 'from-emerald-500 to-teal-600' },
  { name: 'Realme', tagline: 'Hiệu năng bứt phá', accent: 'from-yellow-500 to-orange-500' },
  { name: 'Vivo', tagline: 'Ống kính ZEISS chuẩn pro', accent: 'from-sky-500 to-blue-600' },
];

export const FALLBACK_PHONE_IMG = '/phones/iphone-16-pro-max-1.svg';

export function getApiErrorMessage(err, fallback = 'Đã xảy ra lỗi, vui lòng thử lại') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ERR_NETWORK') {
    return 'Không thể kết nối đến máy chủ Backend (http://localhost:8080). Hãy chắc chắn Spring Boot đang chạy.';
  }
  return fallback;
}
