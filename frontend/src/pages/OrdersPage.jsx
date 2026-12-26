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
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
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

function OrderTimeline({ order }) {
  if (order.status === 'CANCELLED') {
    return (
      <div className="px-5 py-3 bg-rose-50/70 border-b border-rose-100 flex items-center gap-2 text-xs font-bold text-rose-700">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>
          Đơn hàng đã hủy {order.cancelledAt ? `lúc ${formatDateTime(order.cancelledAt)}` : ''} — Điểm thành viên & voucher (nếu có) đã được hoàn lại.
        </span>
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
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [cancellingId, setCancellingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const toast = useToast();

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/orders/my');
      setOrders(res.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Bạn có chắc chắn muốn hủy đơn hàng này? Điểm & voucher sẽ được hoàn lại tự động.')) return;
    setCancellingId(orderId);
    try {
      const res = await axiosClient.patch(`/orders/${orderId}/cancel`);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
      axiosClient
        .get('/users/me')
        .then((me) => updateLocalUser(me.data))
        .catch(() => {});
      toast.success('Đã hủy đơn hàng và hoàn lại tài nguyên thành công');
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

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    {order.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order.id)}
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
    </div>
  );
}
