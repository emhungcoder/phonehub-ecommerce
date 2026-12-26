import { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  X,
  MapPin,
  CreditCard,
  Phone,
  Search,
  CheckSquare,
  Square,
  Truck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import ProductImage from '../../components/ProductImage';
import {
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
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/orders', {
        params: {
          status: statusFilter || undefined,
          size: 50,
        },
      });
      setOrders(res.data.content || []);
      setSelectedIds([]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderCode?.toLowerCase().includes(q) ||
        o.shippingName?.toLowerCase().includes(q) ||
        o.shippingPhone?.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const selectableOrders = visibleOrders.filter((o) => o.status !== 'CANCELLED');
  const allSelected =
    selectableOrders.length > 0 && selectedIds.length === selectableOrders.length;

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
        `Đã chuyển đơn sang "${ORDER_STATUS_MAP[nextStatus]?.label || nextStatus}" và tự động nhắn tin thông báo khách`
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleBulkStatus = async (targetStatus) => {
    if (selectedIds.length === 0) return;
    if (
      targetStatus === 'CANCELLED' &&
      !window.confirm(`Xác nhận hủy hàng loạt ${selectedIds.length} đơn hàng đã chọn?`)
    ) {
      return;
    }
    setBulkBusy(true);
    try {
      const res = await axiosClient.post('/admin/orders/bulk-status', {
        orderIds: selectedIds,
        status: targetStatus,
      });
      toast.success(res.data?.message || 'Cập nhật hàng loạt thành công');
      fetchOrders();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Xử lý đơn hàng</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Xác nhận, chuyển trạng thái giao hàng, hoàn thành kích hoạt IMEI hoặc xử lý hàng loạt.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('')}
              className={`px-3 py-1.5 rounded-md font-medium ${
                statusFilter === ''
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tất cả
            </button>
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {ORDER_STATUS_MAP[status].label}
              </button>
            ))}
          </div>

          <div className="relative md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã đơn, tên, SĐT..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none"
            />
          </div>
        </div>

        {/* Bulk Status Bar */}
        {selectedIds.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="font-semibold tabular-nums">
                Đã chọn {selectedIds.length} đơn hàng
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-slate-400 hover:text-white underline"
              >
                Bỏ chọn
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkStatus('SHIPPING')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium"
              >
                <Truck className="w-3.5 h-3.5" /> Chuyển Đang giao
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkStatus('COMPLETED')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành &amp; Kích hoạt IMEI
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkStatus('CANCELLED')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                <XCircle className="w-3.5 h-3.5" /> Hủy đơn
              </button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="pl-4 pr-2 py-2.5 w-10">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(allSelected ? [] : selectableOrders.map((o) => o.id))
                    }
                    className="text-slate-500 hover:text-slate-900"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-4 h-4 text-slate-900" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="px-3 py-2.5">Mã đơn</th>
                <th className="px-3 py-2.5">Khách hàng</th>
                <th className="px-3 py-2.5">Thanh toán</th>
                <th className="px-3 py-2.5 text-right">Tổng tiền</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={7} rows={5} />
              ) : visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Không có đơn hàng nào
                  </td>
                </tr>
              ) : (
                visibleOrders.map((order) => {
                  const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.PENDING;
                  const checked = selectedIds.includes(order.id);
                  const disabledSelect = order.status === 'CANCELLED';
                  return (
                    <tr
                      key={order.id}
                      className={`hover:bg-slate-50/70 ${checked ? 'bg-slate-50' : ''}`}
                    >
                      <td className="pl-4 pr-2 py-3">
                        <button
                          type="button"
                          disabled={disabledSelect}
                          onClick={() =>
                            setSelectedIds((prev) =>
                              prev.includes(order.id)
                                ? prev.filter((x) => x !== order.id)
                                : [...prev, order.id]
                            )
                          }
                          className="text-slate-400 hover:text-slate-900 disabled:opacity-30"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-slate-900" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-mono text-xs font-semibold text-slate-900">
                          {order.orderCode}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-900">{order.shippingName}</p>
                        <p className="text-[11px] text-slate-500">{order.shippingPhone}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs text-slate-700">
                          {PAYMENT_METHOD_MAP[order.paymentMethod] || order.paymentMethod}
                        </p>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            order.paid
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {order.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {formatVND(order.totalAmount)}
                      </td>
                      <td className="px-3 py-3">
                        <select
                          disabled={updatingId === order.id || order.status === 'CANCELLED'}
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium outline-none cursor-pointer disabled:opacity-60 ${st.badgeClass}`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s} className="bg-white text-slate-800">
                              {ORDER_STATUS_MAP[s].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors"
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

      {/* Clean Flat Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 font-mono">
                  #{selectedOrder.orderCode}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Đặt lúc {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-lg border border-slate-200/80 p-3.5 text-xs">
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-900 uppercase tracking-wider text-[11px]">
                    Người nhận
                  </p>
                  <p className="text-slate-800 font-medium">{selectedOrder.shippingName}</p>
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
                  <p className="font-semibold text-slate-900 uppercase tracking-wider text-[11px]">
                    Thanh toán
                  </p>
                  <p className="text-slate-600 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                    {PAYMENT_METHOD_MAP[selectedOrder.paymentMethod] || selectedOrder.paymentMethod}
                  </p>
                  <p className="text-slate-600">
                    Tình trạng:{' '}
                    <strong className={selectedOrder.paid ? 'text-emerald-700' : 'text-amber-700'}>
                      {selectedOrder.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                    </strong>
                  </p>
                  {selectedOrder.note && (
                    <p className="text-slate-500 italic">Ghi chú: &ldquo;{selectedOrder.note}&rdquo;</p>
                  )}
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-3.5">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="py-3 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-md bg-slate-50 border border-slate-200/70 p-1 shrink-0 overflow-hidden">
                      <ProductImage
                        src={item.productThumbnail}
                        alt={item.productName}
                        iconClassName="w-5 h-5 text-slate-300"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-900">{item.productName}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.color} • {item.storage} • {formatVND(item.unitPrice)} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-900 tabular-nums">
                      {formatVND(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Trạng thái:</span>
                  <select
                    disabled={updatingId === selectedOrder.id || selectedOrder.status === 'CANCELLED'}
                    value={selectedOrder.status}
                    onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_MAP[s].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-right">
                  <p className="text-[11px] text-slate-500">Tổng thanh toán</p>
                  <p className="text-lg font-semibold text-slate-900 tabular-nums">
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
