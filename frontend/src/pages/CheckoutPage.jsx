import { useEffect, useRef, useState } from 'react';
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
  Ticket,
  Award,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProductImage from '../components/ProductImage';
import { formatVND, getApiErrorMessage } from '../utils/format';

export default function CheckoutPage() {
  const { user, updateLocalUser } = useAuth();
  const { items, accessories, subtotal, accessorySavings, shippingFee, clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    shippingName: user?.fullName || '',
    shippingPhone: user?.phone || '',
    shippingAddress: user?.address || '',
    note: '',
    paymentMethod: 'COD',
  });

  // Voucher & Loyalty Points state
  const [activeVouchers, setActiveVouchers] = useState([]);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState(null); // { code, discountAmount }
  const [validatingVoucher, setValidatingVoucher] = useState(false);

  const availablePoints = user?.loyaltyPoints || 0;
  const [pointsToUse, setPointsToUse] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [showVnpayModal, setShowVnpayModal] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const idempotencyRef = useRef({ signature: '', key: '' });

  const generateIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `ph-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  };

  useEffect(() => {
    axiosClient
      .get('/vouchers/active')
      .then((res) => setActiveVouchers(res.data || []))
      .catch(() => {});
    axiosClient
      .get('/addresses')
      .then((res) => {
        const list = res.data || [];
        setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) {
          setForm((prev) => ({
            ...prev,
            shippingName: def.recipientName || prev.shippingName,
            shippingPhone: def.phone || prev.shippingPhone,
            shippingAddress: def.addressLine || prev.shippingAddress,
          }));
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const voucherDiscount = Number(appliedVoucher?.discountAmount || 0);
  const maxUsablePoints = Math.min(
    availablePoints,
    Math.floor(Math.max(0, subtotal - voucherDiscount) / 1000)
  );
  const effectivePoints = Math.min(pointsToUse, maxUsablePoints);
  const pointsDiscount = effectivePoints * 1000;
  const finalTotal = Math.max(0, subtotal - voucherDiscount - pointsDiscount) + shippingFee;

  const handleValidateVoucher = async (codeOverride) => {
    const code = (codeOverride ?? voucherInput).trim();
    if (!code) return;
    setValidatingVoucher(true);
    try {
      const res = await axiosClient.post('/vouchers/validate', {
        code,
        subtotal,
      });
      if (res.data.valid) {
        setAppliedVoucher({
          code: res.data.code,
          discountAmount: Number(res.data.discountAmount || 0),
        });
        setVoucherInput(res.data.code);
        toast.success(`Áp dụng mã ${res.data.code} (-${formatVND(res.data.discountAmount)})`);
      } else {
        setAppliedVoucher(null);
        toast.error(res.data.message || 'Mã giảm giá không hợp lệ');
      }
    } catch (err) {
      setAppliedVoucher(null);
      toast.error(getApiErrorMessage(err));
    } finally {
      setValidatingVoucher(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-sm p-8 sm:p-10 text-center space-y-5 animate-fade-in-up">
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
              Xem đơn hàng & Tải hóa đơn PDF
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
        voucherCode: appliedVoucher?.code || null,
        pointsToUse: effectivePoints,
        accessoryIds: accessories.map((a) => a.id),
        items: items.map((item) => ({
          productId: item.productId,
          color: item.color,
          storage: item.storage,
          quantity: item.quantity,
        })),
      };
      const signature = JSON.stringify({
        items: payload.items,
        accessoryIds: payload.accessoryIds,
        voucherCode: payload.voucherCode,
        pointsToUse: payload.pointsToUse,
        paymentMethod: payload.paymentMethod,
      });
      if (!idempotencyRef.current.key || idempotencyRef.current.signature !== signature) {
        idempotencyRef.current = {
          signature,
          key: generateIdempotencyKey(),
        };
      }
      const res = await axiosClient.post('/orders', payload, {
        headers: { 'Idempotency-Key': idempotencyRef.current.key },
      });
      idempotencyRef.current = { signature: '', key: '' };
      setCreatedOrder(res.data);
      clearCart();
      setShowVnpayModal(false);

      // Refresh user loyalty points in AuthContext
      axiosClient
        .get('/users/me')
        .then((me) => updateLocalUser(me.data))
        .catch(() => {});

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in-up">
      <button
        type="button"
        onClick={() => navigate('/cart')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#2563EB] mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        Quay lại giỏ hàng
      </button>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">
        Thanh toán & Ưu đãi thành viên
      </h1>

      <form onSubmit={handleFormSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left: Shipping + Voucher/Loyalty + Payment */}
        <div className="lg:col-span-7 space-y-6">
          {/* Shipping Info */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">Thông tin người nhận</h2>
              </div>
              <Link to="/profile" className="text-xs font-bold text-[#2563EB] hover:underline">
                Quản lý sổ địa chỉ
              </Link>
            </div>

            {savedAddresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500">Chọn nhanh địa chỉ đã lưu:</p>
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map((addr) => {
                    const isSelected =
                      form.shippingAddress === addr.addressLine &&
                      form.shippingPhone === addr.phone;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            shippingName: addr.recipientName,
                            shippingPhone: addr.phone,
                            shippingAddress: addr.addressLine,
                          }))
                        }
                        className={`text-left px-3 py-2 rounded-xl border text-xs transition-all max-w-full ${
                          isSelected
                            ? 'bg-blue-50 border-[#2563EB] text-[#2563EB]'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        <p className="font-extrabold">
                          {addr.label}
                          {addr.isDefault ? ' • Mặc định' : ''}
                        </p>
                        <p className="text-[11px] opacity-80 truncate max-w-[230px]">
                          {addr.addressLine}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Họ và tên *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={form.shippingName}
                    onChange={(e) => setForm({ ...form, shippingName: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Số điện thoại *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={form.shippingPhone}
                    onChange={(e) => setForm({ ...form, shippingPhone: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Địa chỉ giao hàng *</label>
              <input
                type="text"
                required
                value={form.shippingAddress}
                onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Ghi chú (tuỳ chọn)</label>
              <textarea
                rows={2}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="VD: Giao giờ hành chính..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none resize-none"
              />
            </div>
          </div>

          {/* Voucher & Loyalty Points */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Ticket className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Mã giảm giá & Điểm thành viên
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-extrabold">
                {!user?.membershipTier || user.membershipTier === 'MEMBER'
                  ? 'Thành viên'
                  : `Hạng ${user.membershipTierName}`}
              </span>
            </div>

            {/* Voucher input */}
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder="Nhập mã voucher (VD: WELCOME500K, GOLD10)"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm font-bold uppercase outline-none"
                />
                {appliedVoucher ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherInput('');
                    }}
                    className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-extrabold hover:bg-rose-50"
                  >
                    Bỏ mã
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={validatingVoucher || !voucherInput.trim()}
                    onClick={() => handleValidateVoucher()}
                    className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-extrabold"
                  >
                    {validatingVoucher ? 'Đang kiểm...' : 'Áp dụng'}
                  </button>
                )}
              </div>

              {activeVouchers.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeVouchers.map((v) => {
                    const alreadyUsed = Boolean(v.usedByCurrentUser);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={alreadyUsed}
                        onClick={() => !alreadyUsed && handleValidateVoucher(v.code)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                          alreadyUsed
                            ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                            : appliedVoucher?.code === v.code
                            ? 'bg-blue-50 border-[#2563EB] text-[#2563EB]'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300'
                        }`}
                        title={
                          alreadyUsed
                            ? 'Bạn đã sử dụng mã này rồi (mỗi tài khoản chỉ dùng 1 lần)'
                            : v.description
                        }
                      >
                        {v.code}
                        {alreadyUsed ? ' (Đã dùng)' : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Loyalty points slider */}
            {availablePoints > 0 && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50/80 to-orange-50/60 border border-amber-200/70 space-y-2.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                  <span className="flex items-center gap-1.5 text-slate-800">
                    <Award className="w-4 h-4 text-amber-600" />
                    Dùng điểm tích lũy (Bạn có {availablePoints} điểm)
                  </span>
                  <span className="text-[#EF4444]">-{formatVND(pointsDiscount)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={maxUsablePoints}
                  step={10}
                  value={effectivePoints}
                  onChange={(e) => setPointsToUse(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                  <span>Đang dùng: {effectivePoints} điểm (1 điểm = 1.000₫)</span>
                  <button
                    type="button"
                    onClick={() => setPointsToUse(maxUsablePoints)}
                    className="text-[#2563EB] font-bold hover:underline"
                  >
                    Dùng tối đa
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">Phương thức thanh toán</h2>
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
                  desc: 'Quét mã QR ngân hàng / ví VNPay xác nhận tự động.',
                  icon: QrCode,
                  badge: 'Nhanh chóng',
                },
                {
                  id: 'BANK_TRANSFER',
                  title: 'Chuyển khoản ngân hàng 24/7',
                  desc: 'Chuyển khoản trực tiếp qua VietQR tới tài khoản PhoneHub.',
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
          <div className="sticky top-24 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
            <h2 className="text-lg font-extrabold text-slate-900">
              Đơn hàng ({items.length} máy{accessories.length > 0 ? ` + ${accessories.length} phụ kiện` : ''})
            </h2>

            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.key} className="py-3 flex items-center gap-3">
                  <div className="relative w-14 h-14 rounded-xl bg-slate-50 border border-slate-100 p-1 shrink-0">
                    <ProductImage src={item.thumbnail} alt={item.name} iconClassName="w-6 h-6 text-slate-300" />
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

              {accessories.map((acc) => (
                <div key={`acc-${acc.id}`} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 truncate">
                    {acc.name} <strong className="text-[#EF4444]">(-15%)</strong>
                  </span>
                  <span className="font-extrabold text-slate-900 shrink-0">
                    {formatVND(acc.comboPrice)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Tạm tính</span>
                <span className="font-bold text-slate-900">{formatVND(subtotal)}</span>
              </div>
              {accessorySavings > 0 && (
                <div className="flex justify-between text-emerald-600 text-xs font-bold">
                  <span>Tiết kiệm Combo phụ kiện (-15%)</span>
                  <span>-{formatVND(accessorySavings)}</span>
                </div>
              )}
              {voucherDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Voucher ({appliedVoucher.code})</span>
                  <span>-{formatVND(voucherDiscount)}</span>
                </div>
              )}
              {pointsDiscount > 0 && (
                <div className="flex justify-between text-amber-600 font-bold">
                  <span>Điểm thành viên ({effectivePoints} điểm)</span>
                  <span>-{formatVND(pointsDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Phí giao hàng</span>
                <span className="font-bold text-emerald-600">
                  {shippingFee === 0 ? 'Miễn phí' : formatVND(shippingFee)}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-3 border-t border-slate-100">
                <span className="text-base font-extrabold text-slate-900">Tổng thanh toán</span>
                <span className="text-2xl font-extrabold text-[#EF4444]">
                  {formatVND(finalTotal)}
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
              <span>Hoàn lại điểm & voucher tự động nếu hủy đơn</span>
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
              <div className="w-44 h-44 mx-auto bg-white p-3 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-center">
                <QrCode className="w-36 h-36 text-slate-900" strokeWidth={1.4} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Số tiền cần thanh toán</p>
                <p className="text-2xl font-extrabold text-[#EF4444]">{formatVND(finalTotal)}</p>
              </div>
              <div className="text-xs text-slate-600 bg-white rounded-xl p-3 border border-slate-200/80 text-left space-y-1">
                <p><strong>Ngân hàng:</strong> Vietcombank (VCB)</p>
                <p><strong>Chủ tài khoản:</strong> CONG TY TNHH PHONEHUB VN</p>
                <p><strong>Số tài khoản:</strong> 1029 8888 6868</p>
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
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-extrabold shadow-md disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Xác nhận đã thanh toán
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
