import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Phone,
  User,
  Truck,
  QrCode,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Loader2,
  X,
  ArrowLeft,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { FALLBACK_PHONE_IMG, formatVND, getApiErrorMessage } from '../utils/format';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, subtotal, shippingFee, total, clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    shippingName: user?.fullName || '',
    shippingPhone: user?.phone || '',
    shippingAddress: user?.address || '',
    note: '',
    paymentMethod: 'COD',
  });
  const [submitting, setSubmitting] = useState(false);
  const [showVnpayModal, setShowVnpayModal] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);

  if (createdOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-card p-8 sm:p-10 text-center space-y-5 animate-fade-in-up">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-11 h-11" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Đặt hàng thành công!
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Cảm ơn bạn đã tin tưởng mua sắm tại PhoneHub. Đơn hàng của bạn đang được xử lý và sẽ sớm giao đến tay bạn.
          </p>

          <div className="bg-slate-50 rounded-2xl p-5 text-left space-y-2.5 text-sm border border-slate-200/70">
            <div className="flex justify-between">
              <span className="text-slate-500">Mã đơn hàng:</span>
              <span className="font-extrabold text-[#2563EB]">{createdOrder.orderCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Người nhận:</span>
              <span className="font-bold text-slate-800">{createdOrder.shippingName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tổng thanh toán:</span>
              <span className="font-extrabold text-[#EF4444]">
                {formatVND(createdOrder.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Thanh toán:</span>
              <span className="font-bold text-slate-800">
                {createdOrder.paid ? 'Đã thanh toán' : 'Thanh toán khi nhận hàng (COD)'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/orders"
              className="flex-1 py-3 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm transition-colors"
            >
              Xem lịch sử đơn hàng
            </Link>
            <Link
              to="/products"
              className="flex-1 py-3 px-5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-colors"
            >
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-bold text-slate-800">Giỏ hàng của bạn đang trống</p>
        <Link
          to="/products"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-bold"
        >
          Chọn mua điện thoại
        </Link>
      </div>
    );
  }

  const submitOrderToApi = async (txCode = null) => {
    setSubmitting(true);
    try {
      const payload = {
        shippingName: form.shippingName.trim(),
        shippingPhone: form.shippingPhone.trim(),
        shippingAddress: form.shippingAddress.trim(),
        note: form.note.trim(),
        paymentMethod: form.paymentMethod,
        paymentTransactionCode: txCode,
        items: items.map((item) => ({
          productId: item.productId,
          color: item.color,
          storage: item.storage,
          quantity: item.quantity,
        })),
      };
      const res = await axiosClient.post('/orders', payload);
      setCreatedOrder(res.data);
      clearCart();
      setShowVnpayModal(false);
      toast.success('Đặt hàng thành công!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Đặt hàng thất bại'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!form.shippingName.trim() || !form.shippingPhone.trim() || !form.shippingAddress.trim()) {
      toast.error('Vui lòng điền đầy đủ thông tin giao hàng');
      return;
    }
    if (form.paymentMethod === 'VNPAY_MOCK' || form.paymentMethod === 'BANK_TRANSFER') {
      setShowVnpayModal(true);
    } else {
      submitOrderToApi();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={() => navigate('/cart')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#2563EB] mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        Quay lại giỏ hàng
      </button>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">
        Thanh toán & Giao hàng
      </h1>

      <form onSubmit={handleFormSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left: Shipping + Payment */}
        <div className="lg:col-span-7 space-y-6">
          {/* Shipping Info */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Thông tin người nhận
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Họ và tên *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={form.shippingName}
                    onChange={(e) => setForm({ ...form, shippingName: e.target.value })}
                    placeholder="Nguyễn Văn A"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Số điện thoại *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={form.shippingPhone}
                    onChange={(e) => setForm({ ...form, shippingPhone: e.target.value })}
                    placeholder="0912 345 678"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Địa chỉ giao hàng chi tiết *
              </label>
              <input
                type="text"
                required
                value={form.shippingAddress}
                onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Ghi chú giao hàng (tuỳ chọn)
              </label>
              <textarea
                rows={2}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="VD: Giao giờ hành chính, gọi trước khi đến..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none resize-none"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Phương thức thanh toán
              </h2>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'COD',
                  title: 'Thanh toán khi nhận hàng (COD)',
                  desc: 'Kiểm tra nguyên seal và thanh toán tiền mặt cho nhân viên giao hàng.',
                  icon: Truck,
                  badge: 'Phổ biến',
                },
                {
                  id: 'VNPAY_MOCK',
                  title: 'Thanh toán VNPay QR (Giả lập)',
                  desc: 'Quét mã QR ngân hàng / ví VNPay xác nhận tự động trong 3 giây.',
                  icon: QrCode,
                  badge: 'Nhanh chóng',
                },
                {
                  id: 'BANK_TRANSFER',
                  title: 'Chuyển khoản ngân hàng 24/7',
                  desc: 'Chuyển khoản trực tiếp qua VietQR tới tài khoản công ty PhoneHub.',
                  icon: CreditCard,
                  badge: null,
                },
              ].map((method) => {
                const Icon = method.icon;
                const active = form.paymentMethod === method.id;
                return (
                  <label
                    key={method.id}
                    className={`flex items-start gap-3.5 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      active
                        ? 'border-[#2563EB] bg-blue-50/60'
                        : 'border-slate-200 hover:border-blue-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.id}
                      checked={active}
                      onChange={() => setForm({ ...form, paymentMethod: method.id })}
                      className="mt-1 accent-[#2563EB]"
                    />
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-[#2563EB]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{method.title}</span>
                        {method.badge && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#2563EB] text-[10px] font-extrabold">
                            {method.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{method.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-5">
            <h2 className="text-lg font-extrabold text-slate-900">
              Đơn hàng ({items.length} sản phẩm)
            </h2>

            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.key} className="py-3 flex items-center gap-3">
                  <div className="relative w-14 h-14 rounded-xl bg-slate-50 border border-slate-100 p-1 shrink-0">
                    <img
                      src={item.thumbnail || FALLBACK_PHONE_IMG}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_PHONE_IMG;
                      }}
                      alt={item.name}
                      className="w-full h-full object-contain"
                    />
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.color} • {item.storage}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-slate-900">
                    {formatVND(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Tạm tính</span>
                <span className="font-bold text-slate-900">{formatVND(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Phí giao hàng</span>
                <span className="font-bold text-emerald-600">
                  {shippingFee === 0 ? 'Miễn phí' : formatVND(shippingFee)}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-2 border-t border-slate-100">
                <span className="text-base font-extrabold text-slate-900">Tổng cộng</span>
                <span className="text-2xl font-extrabold text-[#EF4444]">
                  {formatVND(total)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-105 disabled:opacity-60 text-white font-extrabold text-sm shadow-lg shadow-orange-500/25 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Đang xử lý đơn hàng...
                </>
              ) : form.paymentMethod === 'COD' ? (
                'Xác nhận đặt hàng'
              ) : (
                'Tiếp tục thanh toán QR'
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Thông tin thanh toán được bảo mật tuyệt đối</span>
            </div>
          </div>
        </div>
      </form>

      {/* Mock VNPay / Bank Transfer Modal */}
      {showVnpayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5 animate-fade-in-up">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#2563EB] text-white text-xs font-extrabold">
                  {form.paymentMethod === 'VNPAY_MOCK' ? 'VNPAY QR' : 'VIETQR 24/7'}
                </span>
                <h3 className="text-base font-extrabold text-slate-900">
                  Cổng thanh toán giả lập
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVnpayModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-slate-50 rounded-2xl p-5 border border-blue-100 text-center space-y-3">
              {/* Simulated QR code SVG */}
              <div className="w-44 h-44 mx-auto bg-white p-3 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-center">
                <QrCode className="w-36 h-36 text-slate-900" strokeWidth={1.4} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Số tiền cần thanh toán</p>
                <p className="text-2xl font-extrabold text-[#EF4444]">{formatVND(total)}</p>
              </div>
              <div className="text-xs text-slate-600 bg-white rounded-xl p-3 border border-slate-200/80 text-left space-y-1">
                <p>
                  <strong>Ngân hàng:</strong> Vietcombank (VCB)
                </p>
                <p>
                  <strong>Chủ tài khoản:</strong> CONG TY TNHH PHONEHUB VN
                </p>
                <p>
                  <strong>Số tài khoản:</strong> 1029 8888 6868
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowVnpayModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrderToApi(`VNP${Date.now().toString().slice(-8)}`)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-extrabold shadow-md shadow-blue-500/25 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Xác nhận đã thanh toán
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
