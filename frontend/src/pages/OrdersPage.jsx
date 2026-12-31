import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Clock,
  MapPin,
  CreditCard,
  XCircle,
  FileDown,
  ShieldCheck,
  CheckCircle2,
  Truck,
  Loader2,
  X,
  RefreshCcw,
  Wrench,
  Upload,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useOrderNotifications } from '../context/OrderNotificationContext';
import { useToast } from '../context/ToastContext';
import ProductImage from '../components/ProductImage';
import EmptyState from '../components/EmptyState';
import { OrderCardSkeleton } from '../components/Skeletons';
import {
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_MAP,
  formatDateTime,
  formatVND,
  getApiErrorMessage,
} from '../utils/format';

const CUSTOMER_CANCEL_REASONS = [
  'Đổi ý không mua nữa',
  'Muốn thay đổi sản phẩm hoặc màu sắc',
  'Nhập nhầm địa chỉ / số điện thoại',
  'Tìm thấy mức giá tốt hơn',
];

function OrderTimeline({ order }) {
  if (order.status === 'CANCELLED') {
    const refundAmt = order.refundAmount > 0 ? order.refundAmount : order.totalAmount;
    return (
      <div className="px-5 py-3.5 bg-rose-50/70 border-b border-rose-100 space-y-2 text-xs">
        <div className="flex items-start gap-2 font-bold text-rose-700">
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p>
              Đơn hàng đã hủy {order.cancelledAt ? `lúc ${formatDateTime(order.cancelledAt)}` : ''}
              {order.cancelledBy ? ` • bởi ${order.cancelledBy}` : ''}
            </p>
            {order.cancelReason && (
              <p className="font-semibold text-rose-600">
                Lý do hủy: &ldquo;{order.cancelReason}&rdquo;
              </p>
            )}
            <p className="font-medium text-rose-600/90">
              Điểm thành viên &amp; voucher (nếu có) đã được hoàn lại tự động.
            </p>
          </div>
        </div>
        {order.refundStatus === 'PENDING_REFUND' && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
            <RefreshCcw className="w-3.5 h-3.5 shrink-0" />
            <span>
              Đang chờ hoàn tiền <strong>{formatVND(refundAmt)}</strong> — Bộ phận CSKH/kế toán đang xử lý hoàn tiền cho bạn.
            </span>
          </div>
        )}
        {order.refundStatus === 'REFUNDED' && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Đã hoàn tiền <strong>{formatVND(refundAmt)}</strong>
              {order.refundTransactionCode ? ` • Mã GD: ${order.refundTransactionCode}` : ''}
              {order.refundedAt ? ` • ${formatDateTime(order.refundedAt)}` : ''}
            </span>
          </div>
        )}
      </div>
    );
  }

  const stepIndex =
    order.status === 'COMPLETED' ? 2 : order.status === 'SHIPPING' ? 1 : 0;

  const steps = [
    { label: 'Đặt hàng thành công', time: order.createdAt, icon: Clock },
    { label: 'Đang giao hàng', time: order.shippedAt, icon: Truck },
    { label: 'Hoàn thành & Bảo hành', time: order.completedAt, icon: CheckCircle2 },
  ];

  return (
    <div className="px-5 py-4 bg-white border-b border-slate-100">
      <div className="grid grid-cols-3 gap-2 relative">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const active = idx <= stepIndex;
          return (
            <div key={step.label} className="flex flex-col items-center text-center relative">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all z-10 ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <p
                className={`text-[11px] font-bold mt-1.5 ${
                  active ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {step.label}
              </p>
              {step.time && (
                <p className="text-[10px] text-slate-400 mt-0.5 hidden sm:block">
                  {formatDateTime(step.time)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const { updateLocalUser } = useAuth();
  const { unreadCount, markAllAsRead } = useOrderNotifications();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);
  const [myRmas, setMyRmas] = useState([]);
  const [rmaModal, setRmaModal] = useState(null); // { order, productId, imei, requestType, reason, evidenceImages }
  const [rmaUploading, setRmaUploading] = useState(false);
  const [rmaSubmitting, setRmaSubmitting] = useState(false);
  const toast = useToast();

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const [ordRes, rmaRes] = await Promise.all([
        axiosClient.get('/orders/my'),
        axiosClient.get('/rma/my').catch(() => ({ data: [] })),
      ]);
      setOrders(ordRes.data || []);
      setMyRmas(rmaRes.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const openRmaModal = (order) => {
    const eligibleItems = (order.items || []).filter((i) => i.itemType !== 'ACCESSORY');
    const firstItem = eligibleItems[0] || order.items?.[0];
    if (!firstItem) return;
    const matchedWarranty = (order.warranties || []).find((w) => w.productId === firstItem.productId);
    setRmaModal({
      order,
      eligibleItems,
      productId: String(firstItem.productId),
      imei: matchedWarranty?.imei || '',
      requestType: 'WARRANTY_REPAIR',
      reason: '',
      evidenceImages: [],
    });
  };

  const handleRmaImageUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if (files.length === 0 || !rmaModal) return;
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    setRmaUploading(true);
    try {
      const res = await axiosClient.post('/upload?folder=rma', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const urls = (res.data || []).map((f) => f.url);
      setRmaModal((prev) => ({
        ...prev,
        evidenceImages: [...prev.evidenceImages, ...urls].slice(0, 3),
      }));
      toast.success(`Đã tải lên ${urls.length} ảnh minh chứng`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Tải ảnh thất bại'));
    } finally {
      setRmaUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmitRma = async (e) => {
    e.preventDefault();
    if (!rmaModal) return;
    if (rmaModal.reason.trim().length < 5) {
      toast.error('Vui lòng mô tả lỗi/lý do ít nhất 5 ký tự');
      return;
    }
    setRmaSubmitting(true);
    try {
      const res = await axiosClient.post('/rma', {
        orderId: rmaModal.order.id,
        productId: Number(rmaModal.productId),
        imei: rmaModal.imei || null,
        requestType: rmaModal.requestType,
        reason: rmaModal.reason.trim(),
        evidenceImages: rmaModal.evidenceImages,
      });
      setMyRmas((prev) => [res.data, ...prev]);
      toast.success(`Đã gửi yêu cầu #${res.data.rmaCode}!`);
      setRmaModal(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setRmaSubmitting(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    markAllAsRead();
  }, []);

  useEffect(() => {
    if (unreadCount > 0) {
      markAllAsRead();
    }
  }, [unreadCount, markAllAsRead]);

  useEffect(() => {
    const onOrderUpdated = (event) => {
      axiosClient
        .get('/orders/my')
        .then((res) => setOrders(res.data || []))
        .catch(() => {});
      const status = event?.detail?.status;
      if (status === 'COMPLETED' || status === 'CANCELLED') {
        axiosClient
          .get('/users/me')
          .then((me) => updateLocalUser(me.data))
          .catch(() => {});
      }
      markAllAsRead();
    };
    window.addEventListener('phonehub:user-order-updated', onOrderUpdated);
    return () => window.removeEventListener('phonehub:user-order-updated', onOrderUpdated);
  }, [markAllAsRead, updateLocalUser]);

  const openCancelModal = (order) => {
    setCancelTargetOrder(order);
    setCancelReason('');
  };

  const handleConfirmCancelOrder = async (e) => {
    e.preventDefault();
    if (!cancelTargetOrder) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 3) {
      toast.error('Vui lòng nhập lý do hủy đơn (tối thiểu 3 ký tự)');
      return;
    }
    setCancellingId(cancelTargetOrder.id);
    try {
      const res = await axiosClient.patch(`/orders/${cancelTargetOrder.id}/cancel`, {
        reason: trimmed,
      });
      setOrders((prev) => prev.map((o) => (o.id === cancelTargetOrder.id ? res.data : o)));
      axiosClient
        .get('/users/me')
        .then((me) => updateLocalUser(me.data))
        .catch(() => {});
      toast.success(
        cancelTargetOrder.paid
          ? 'Đã hủy đơn hàng. Yêu cầu hoàn tiền đã được gửi tới bộ phận xử lý.'
          : 'Đã hủy đơn hàng và hoàn lại tài nguyên thành công'
      );
      setCancelTargetOrder(null);
      setCancelReason('');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadInvoice = async (order) => {
    setDownloadingId(order.id);
    try {
      const res = await axiosClient.get(`/orders/${order.id}/invoice`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PhoneHub-Invoice-${order.orderCode}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Đã tải hóa đơn PDF cho đơn #${order.orderCode}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải hóa đơn PDF'));
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredOrders =
    filterStatus === 'ALL' ? orders : orders.filter((o) => o.status === filterStatus);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Lịch sử đơn hàng & Hóa đơn điện tử
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Theo dõi tiến trình giao hàng, mã IMEI bảo hành 12 tháng và tải hóa đơn VAT PDF
        </p>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { key: 'ALL', label: 'Tất cả' },
          { key: 'PENDING', label: 'Chờ xác nhận' },
          { key: 'SHIPPING', label: 'Đang giao' },
          { key: 'COMPLETED', label: 'Hoàn thành' },
          { key: 'CANCELLED', label: 'Đã hủy' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterStatus(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              filterStatus === tab.key
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <OrderCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Chưa có đơn hàng nào"
          description="Bạn chưa có đơn hàng nào trong mục này. Khám phá các mẫu điện thoại mới nhất và đặt hàng ngay hôm nay!"
          actionLabel="Mua sắm ngay"
          actionTo="/products"
          secondaryLabel="Xem Flash Sale"
          secondaryTo="/products?flashSale=true"
        />
      ) : (
        <div className="space-y-5">
          {filteredOrders.map((order) => {
            const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.PENDING;
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-lg transition-shadow overflow-hidden"
              >
                {/* Header */}
                <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-extrabold text-[#2563EB]">
                      #{order.orderCode}
                    </span>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingId === order.id}
                      onClick={() => handleDownloadInvoice(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-[#2563EB] text-xs font-bold text-slate-700 hover:text-[#2563EB] transition-colors disabled:opacity-50"
                    >
                      {downloadingId === order.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      Hóa đơn PDF
                    </button>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${st.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
                      {st.label}
                    </span>
                  </div>
                </div>

                {/* Order Progress Timeline */}
                <OrderTimeline order={order} />

                {/* Items */}
                <div className="divide-y divide-slate-100 px-5">
                  {order.items?.map((item) => (
                    <div key={item.id} className="py-4 flex items-center gap-4">
                      <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 p-1.5 shrink-0 overflow-hidden">
                        <ProductImage
                          src={item.productThumbnail}
                          alt={item.productName}
                          iconClassName="w-7 h-7 text-slate-300"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        {item.itemType === 'ACCESSORY' ? (
                          <p className="text-sm font-bold text-slate-900 line-clamp-1">
                            {item.productName}
                          </p>
                        ) : (
                          <Link
                            to={`/products/${item.productId}`}
                            className="text-sm font-bold text-slate-900 hover:text-[#2563EB] line-clamp-1"
                          >
                            {item.productName}
                          </Link>
                        )}
                        <p className="text-xs text-slate-500 mt-0.5">
                          Phiên bản: {item.color || 'Tiêu chuẩn'} • {item.storage || '-'} • SL: x{item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatVND(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Activated IMEIs & Electronic Warranties */}
                {order.warranties?.length > 0 && (
                  <div className="mx-5 mb-4 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
                    <p className="text-xs font-extrabold text-emerald-800 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Mã IMEI đã kích hoạt Bảo hành điện tử 12 tháng:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {order.warranties.map((w) => (
                        <Link
                          key={w.id}
                          to={`/warranty?imei=${encodeURIComponent(w.imei)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-emerald-200 text-xs font-mono font-extrabold text-[#2563EB] hover:bg-blue-50 transition-colors"
                        >
                          {w.imei}
                          <span className="font-sans font-semibold text-emerald-600">
                            ({w.remainingDays}d)
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Existing RMA Requests for this order */}
                {myRmas.some((r) => r.orderId === order.id) && (
                  <div className="mx-5 mb-4 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1.5 text-xs">
                    <p className="font-extrabold text-amber-900 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-amber-600" />
                      Yêu cầu Đổi trả / Bảo hành đã gửi:
                    </p>
                    {myRmas
                      .filter((r) => r.orderId === order.id)
                      .map((r) => (
                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-amber-900">
                          <span>
                            <strong className="font-mono">#{r.rmaCode}</strong> — {r.productName}{' '}
                            ({r.requestType === 'RETURN_7D' ? 'Đổi trả 7 ngày' : 'Bảo hành'})
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-amber-300 text-[11px] font-bold">
                            {r.status}
                          </span>
                        </div>
                      ))}
                  </div>
                )}

                {/* Footer */}
                <div className="px-5 py-4 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        <strong>{order.shippingName}</strong> ({order.shippingPhone}) — {order.shippingAddress}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {PAYMENT_METHOD_MAP[order.paymentMethod] || order.paymentMethod} •{' '}
                        <strong className={order.paid ? 'text-emerald-600' : 'text-amber-600'}>
                          {order.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                        </strong>
                      </span>
                    </p>
                    {(order.voucherDiscount > 0 || order.pointsDiscount > 0 || order.pointsEarned > 0) && (
                      <p className="text-[11px] font-semibold text-emerald-700">
                        {order.voucherDiscount > 0 && `Voucher (${order.voucherCode}): -${formatVND(order.voucherDiscount)}  `}
                        {order.pointsDiscount > 0 && `Đổi điểm: -${formatVND(order.pointsDiscount)}  `}
                        {order.pointsEarned > 0 && `• Tích lũy +${order.pointsEarned} điểm`}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
                    {order.status === 'COMPLETED' && (
                      <button
                        type="button"
                        onClick={() => openRmaModal(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold transition-colors"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Đổi trả / Bảo hành
                      </button>
                    )}

                    {order.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => openCancelModal(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        Hủy đơn
                      </button>
                    )}

                    <div className="text-right">
                      <p className="text-xs text-slate-500">Tổng thanh toán</p>
                      <p className="text-lg font-extrabold text-[#EF4444]">
                        {formatVND(order.totalAmount)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Order Reason Modal */}
      {cancelTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmCancelOrder}
            className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden animate-fade-in-up"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Hủy đơn hàng #{cancelTargetOrder.orderCode}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Vui lòng cho chúng tôi biết lý do hủy đơn
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(cancellingId)}
                onClick={() => setCancelTargetOrder(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {cancelTargetOrder.paid && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed flex items-start gap-2">
                  <RefreshCcw className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Đơn hàng <strong>đã thanh toán</strong> — sau khi hủy, yêu cầu hoàn tiền{' '}
                    <strong>{formatVND(cancelTargetOrder.totalAmount)}</strong> sẽ được chuyển ngay cho bộ phận xử lý hoàn tiền.
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">Chọn nhanh lý do:</p>
                <div className="flex flex-wrap gap-2">
                  {CUSTOMER_CANCEL_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCancelReason(preset)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        cancelReason === preset
                          ? 'bg-rose-50 border-rose-400 text-rose-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Lý do hủy đơn *
                </label>
                <textarea
                  rows={3}
                  maxLength={300}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Nhập chi tiết lý do bạn muốn hủy đơn hàng (tối thiểu 3 ký tự)..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-rose-400 text-sm outline-none resize-none"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={Boolean(cancellingId)}
                onClick={() => setCancelTargetOrder(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600"
              >
                Quay lại
              </button>
              <button
                type="submit"
                disabled={Boolean(cancellingId) || cancelReason.trim().length < 3}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold"
              >
                {cancellingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Xác nhận hủy đơn
              </button>
            </div>
          </form>
        </div>
      )}
      {/* RMA Request Modal */}
      {rmaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitRma}
            className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-fade-in-up"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Yêu cầu Đổi trả / Bảo hành — #{rmaModal.order.orderCode}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đổi trả trong 7 ngày hoặc gửi yêu cầu bảo hành kỹ thuật kèm ảnh lỗi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRmaModal(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Sản phẩm cần hỗ trợ *</label>
                <select
                  value={rmaModal.productId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const w = (rmaModal.order.warranties || []).find((x) => String(x.productId) === pid);
                    setRmaModal((prev) => ({
                      ...prev,
                      productId: pid,
                      imei: w?.imei || '',
                    }));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold outline-none"
                >
                  {rmaModal.eligibleItems.map((it) => (
                    <option key={it.id} value={it.productId}>
                      {it.productName} ({it.color || 'Tiêu chuẩn'} • {it.storage || '-'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRmaModal((p) => ({ ...p, requestType: 'WARRANTY_REPAIR' }))}
                  className={`p-3 rounded-xl border-2 text-left font-bold ${
                    rmaModal.requestType === 'WARRANTY_REPAIR'
                      ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Bảo hành kỹ thuật
                  <p className="text-[11px] font-medium opacity-80 mt-0.5">Trong 12 tháng</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRmaModal((p) => ({ ...p, requestType: 'RETURN_7D' }))}
                  className={`p-3 rounded-xl border-2 text-left font-bold ${
                    rmaModal.requestType === 'RETURN_7D'
                      ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Đổi trả 7 ngày
                  <p className="text-[11px] font-medium opacity-80 mt-0.5">Lỗi NSX / không đúng mô tả</p>
                </button>
              </div>

              {rmaModal.imei && (
                <p className="text-[11px] text-slate-600">
                  IMEI thiết bị: <strong className="font-mono text-slate-900">{rmaModal.imei}</strong>
                </p>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Mô tả chi tiết lỗi / lý do *</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  required
                  value={rmaModal.reason}
                  onChange={(e) => setRmaModal((p) => ({ ...p, reason: e.target.value }))}
                  placeholder="VD: Màn hình xuất hiện sọc xanh sau 2 ngày sử dụng..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-slate-700">Ảnh minh chứng (tối đa 3 ảnh)</label>
                <div className="flex flex-wrap items-center gap-2">
                  {rmaModal.evidenceImages.map((url, idx) => (
                    <div key={url} className="relative w-16 h-16 rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                      <img src={url} alt={`evidence-${idx}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setRmaModal((p) => ({
                            ...p,
                            evidenceImages: p.evidenceImages.filter((u) => u !== url),
                          }))
                        }
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/70 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {rmaModal.evidenceImages.length < 3 && (
                    <label className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] flex flex-col items-center justify-center cursor-pointer text-slate-400 hover:text-[#2563EB]">
                      {rmaUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span className="text-[10px] mt-0.5">Tải ảnh</span>
                      <input type="file" accept="image/*" multiple className="hidden" onChange={handleRmaImageUpload} />
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRmaModal(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={rmaSubmitting || rmaUploading || rmaModal.reason.trim().length < 5}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-extrabold"
              >
                {rmaSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Gửi yêu cầu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
