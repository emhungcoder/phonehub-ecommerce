import { useEffect, useState } from 'react';
import { Eye, X, MapPin, CreditCard, Phone } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import {
  FALLBACK_PHONE_IMG,
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_MAP,
  formatDateTime,
  formatVND,
  getApiErrorMessage,
} from '../../utils/format';

const STATUS_OPTIONS = ['PENDING', 'SHIPPING', 'COMPLETED', 'CANCELLED'];

export default function AdminOrdersPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/orders', {
        params: {
          status: statusFilter || undefined,
          size: 40,
        },
      });
      setOrders(res.data.content || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await axiosClient.patch(`/admin/orders/${orderId}/status`, {
        status: nextStatus,
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(res.data);
      }
      toast.success(
        `Đã cập nhật trạng thái thành "${ORDER_STATUS_MAP[nextStatus]?.label || nextStatus}"`
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Quản lý đơn hàng</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Theo dõi và cập nhật tiến trình giao hàng từ Chờ xác nhận đến Hoàn thành
        </p>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            statusFilter === ''
              ? 'bg-[#2563EB] text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-300'
          }`}
        >
          Tất cả đơn hàng
        </button>
        {STATUS_OPTIONS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              statusFilter === status
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-300'
            }`}
          >
            {ORDER_STATUS_MAP[status].label}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Mã đơn</th>
                <th className="px-5 py-3.5">Khách hàng</th>
                <th className="px-5 py-3.5">Thanh toán</th>
                <th className="px-5 py-3.5">Tổng tiền</th>
                <th className="px-5 py-3.5">Cập nhật trạng thái</th>
                <th className="px-5 py-3.5 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={6} rows={5} />
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    Không có đơn hàng nào
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.PENDING;
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-extrabold text-[#2563EB]">{order.orderCode}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-800">{order.shippingName}</p>
                        <p className="text-xs text-slate-500">{order.shippingPhone}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-xs font-semibold text-slate-700">
                          {PAYMENT_METHOD_MAP[order.paymentMethod] || order.paymentMethod}
                        </p>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            order.paid
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {order.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-extrabold text-[#EF4444]">
                        {formatVND(order.totalAmount)}
                      </td>
                      <td className="px-5 py-4">
                        <select
                          disabled={updatingId === order.id || order.status === 'CANCELLED'}
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer disabled:opacity-60 ${st.badgeClass}`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s} className="bg-white text-slate-800">
                              {ORDER_STATUS_MAP[s].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-xs font-bold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Chi tiết đơn hàng #{selectedOrder.orderCode}
                </h2>
                <p className="text-xs text-slate-500">
                  Đặt lúc {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-2xl p-4 text-xs sm:text-sm">
                <div className="space-y-1.5">
                  <p className="font-extrabold text-slate-800">Thông tin giao hàng</p>
                  <p className="text-slate-700 font-semibold">{selectedOrder.shippingName}</p>
                  <p className="text-slate-600 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {selectedOrder.shippingPhone}
                  </p>
                  <p className="text-slate-600 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    {selectedOrder.shippingAddress}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="font-extrabold text-slate-800">Thanh toán & Trạng thái</p>
                  <p className="text-slate-600 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                    {PAYMENT_METHOD_MAP[selectedOrder.paymentMethod] || selectedOrder.paymentMethod}
                  </p>
                  <p className="text-slate-600">
                    Tình trạng:{' '}
                    <strong className={selectedOrder.paid ? 'text-emerald-600' : 'text-amber-600'}>
                      {selectedOrder.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                    </strong>
                  </p>
                  {selectedOrder.note && (
                    <p className="text-slate-500 italic">Ghi chú: &ldquo;{selectedOrder.note}&rdquo;</p>
                  )}
                </div>
              </div>

              {/* Items */}
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl px-4">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-center gap-3.5">
                    <img
                      src={item.productThumbnail || FALLBACK_PHONE_IMG}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_PHONE_IMG;
                      }}
                      alt={item.productName}
                      className="w-14 h-14 rounded-xl bg-slate-50 p-1 object-contain shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900">{item.productName}</p>
                      <p className="text-xs text-slate-500">
                        {item.color} • {item.storage} • {formatVND(item.unitPrice)} x {item.quantity}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-slate-900">
                      {formatVND(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">Đổi trạng thái:</span>
                  <select
                    disabled={updatingId === selectedOrder.id || selectedOrder.status === 'CANCELLED'}
                    value={selectedOrder.status}
                    onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_MAP[s].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-right">
                  <p className="text-xs text-slate-500">Tổng thanh toán</p>
                  <p className="text-xl font-extrabold text-[#EF4444]">
                    {formatVND(selectedOrder.totalAmount)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
