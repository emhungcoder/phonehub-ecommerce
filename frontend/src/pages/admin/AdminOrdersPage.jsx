import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Lock,
  Hand,
  Undo2,
  ArrowRight,
  AlertTriangle,
  Loader2,
  RefreshCcw,
  Download,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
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

const ALLOWED_NEXT_STATUSES = {
  PENDING: ['PENDING', 'SHIPPING', 'CANCELLED'],
  SHIPPING: ['SHIPPING', 'COMPLETED', 'CANCELLED'],
  COMPLETED: ['COMPLETED'],
  CANCELLED: ['CANCELLED'],
};

const STAFF_CANCEL_REASONS = [
  'Hết hàng trong kho',
  'Khách yêu cầu hủy qua chat/điện thoại',
  'Không liên hệ được người nhận',
  'Đơn hàng có dấu hiệu gian lận',
];

function getStatusConsequence(toStatus) {
  switch (toStatus) {
    case 'SHIPPING':
      return {
        tone: 'bg-blue-50 border-blue-200 text-blue-800',
        text: 'Hệ thống sẽ ghi nhận mốc xuất kho và tự động gửi tin nhắn báo đang giao hàng cho khách trong khung Chat.',
      };
    case 'COMPLETED':
      return {
        tone: 'bg-emerald-50 border-emerald-200 text-emerald-800',
        text: 'Tự động đánh dấu đã thanh toán, cộng điểm thưởng & xét nâng hạng thành viên, cấp mã IMEI bảo hành 12 tháng cho điện thoại, gửi tin nhắn kèm IMEI cho khách và KHÓA vĩnh viễn trạng thái đơn hàng.',
      };
    case 'CANCELLED':
      return {
        tone: 'bg-red-50 border-red-200 text-red-800',
        text: 'Hoàn trả tồn kho sản phẩm/phụ kiện, hoàn điểm thưởng & lượt voucher về tài khoản khách, gửi tin nhắn thông báo hủy và KHÔNG THỂ hoàn tác sau khi xác nhận.',
      };
    default:
      return {
        tone: 'bg-amber-50 border-amber-200 text-amber-800',
        text: 'Đơn hàng sẽ quay về trạng thái Chờ xác nhận.',
      };
  }
}

export default function AdminOrdersPage() {
  const { user, isSuperAdmin } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('ALL'); // ALL | UNASSIGNED | MINE
  const [refundFilterOnly, setRefundFilterOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [refundDialog, setRefundDialog] = useState(null);
  const [refundTxCode, setRefundTxCode] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [refunding, setRefunding] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const selectedOrderIdRef = useRef(null);
  useEffect(() => {
    selectedOrderIdRef.current = selectedOrder?.id || null;
  }, [selectedOrder]);

  const currentEmail = (user?.email || '').toLowerCase();

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await axiosClient.get('/admin/orders', {
          params: {
            status: statusFilter || undefined,
            size: 50,
          },
        });
        const list = res.data.content || [];
        setOrders(list);
        if (!silent) setSelectedIds([]);
        if (selectedOrderIdRef.current) {
          const updated = list.find((o) => o.id === selectedOrderIdRef.current);
          if (updated) setSelectedOrder(updated);
        }
      } catch (err) {
        if (!silent) toast.error(getApiErrorMessage(err));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    fetchOrders(false);
  }, [fetchOrders]);

  // Live refresh whenever a new order arrives or another staff claims/releases/updates an order
  useEffect(() => {
    const onOrderEvent = () => {
      fetchOrders(true);
    };
    window.addEventListener('phonehub:admin-order-updated', onOrderEvent);
    return () => window.removeEventListener('phonehub:admin-order-updated', onOrderEvent);
  }, [fetchOrders]);

  const isTerminal = (order) =>
    order.status === 'CANCELLED' || order.status === 'COMPLETED';
  const isOwnedByMe = (order) =>
    Boolean(order.assignedToEmail) && order.assignedToEmail.toLowerCase() === currentEmail;
  const isOwnedByOther = (order) =>
    Boolean(order.assignedToEmail) && order.assignedToEmail.toLowerCase() !== currentEmail;

  const pendingRefundCountInList = useMemo(
    () => orders.filter((o) => o.refundStatus === 'PENDING_REFUND').length,
    [orders]
  );

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (refundFilterOnly && o.refundStatus !== 'PENDING_REFUND') return false;
      if (ownerFilter === 'UNASSIGNED' && o.assignedToEmail) return false;
      if (ownerFilter === 'MINE' && !isOwnedByMe(o)) return false;
      if (!q) return true;
      return (
        o.orderCode?.toLowerCase().includes(q) ||
        o.shippingName?.toLowerCase().includes(q) ||
        o.shippingPhone?.toLowerCase().includes(q) ||
        o.assignedToName?.toLowerCase().includes(q)
      );
    });
  }, [orders, ownerFilter, refundFilterOnly, search, currentEmail]);

  const selectableOrders = visibleOrders.filter(
    (o) => !isTerminal(o) && !isOwnedByOther(o)
  );
  const allSelected =
    selectableOrders.length > 0 && selectedIds.length === selectableOrders.length;

  const syncOrderRow = (updatedOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
    if (selectedOrder?.id === updatedOrder.id) {
      setSelectedOrder(updatedOrder);
    }
    window.dispatchEvent(new CustomEvent('phonehub:admin-order-updated'));
  };

  const handleClaim = async (order) => {
    setBusyId(order.id);
    try {
      const res = await axiosClient.post(`/admin/orders/${order.id}/claim`);
      syncOrderRow(res.data);
      toast.success(`Bạn đã nhận xử lý đơn #${order.orderCode}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      fetchOrders(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleRelease = async (order) => {
    const ownedByOther = isOwnedByOther(order);
    if (
      ownedByOther &&
      !window.confirm(
        `Thu hồi quyền xử lý đơn #${order.orderCode} từ ${order.assignedToName}?`
      )
    ) {
      return;
    }
    setBusyId(order.id);
    try {
      const res = await axiosClient.post(`/admin/orders/${order.id}/release`);
      syncOrderRow(res.data);
      setSelectedIds((prev) => prev.filter((id) => id !== order.id));
      toast.success(
        ownedByOther
          ? `Đã thu hồi đơn #${order.orderCode}`
          : `Đã nhả đơn #${order.orderCode} về hàng chờ`
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      fetchOrders(true);
    } finally {
      setBusyId(null);
    }
  };

  const openSingleStatusConfirm = (order, nextStatus) => {
    if (!nextStatus || nextStatus === order.status) return;
    setCancelReason('');
    setConfirmDialog({
      mode: 'single',
      order,
      fromStatus: order.status,
      toStatus: nextStatus,
    });
  };

  const openBulkStatusConfirm = (targetStatus) => {
    if (selectedIds.length === 0) return;
    setCancelReason('');
    const paidCount = orders.filter((o) => selectedIds.includes(o.id) && o.paid).length;
    setConfirmDialog({
      mode: 'bulk',
      orderIds: [...selectedIds],
      paidCount,
      toStatus: targetStatus,
    });
  };

  const executeConfirmedStatusChange = async () => {
    if (!confirmDialog) return;
    const isCancel = confirmDialog.toStatus === 'CANCELLED';
    const trimmedReason = cancelReason.trim();
    if (isCancel && trimmedReason.length < 3) {
      toast.error('Vui lòng nhập lý do hủy đơn (tối thiểu 3 ký tự)');
      return;
    }
    setConfirming(true);
    try {
      if (confirmDialog.mode === 'single') {
        const { order, toStatus } = confirmDialog;
        const res = await axiosClient.patch(`/admin/orders/${order.id}/status`, {
          status: toStatus,
          cancelReason: isCancel ? trimmedReason : undefined,
        });
        syncOrderRow(res.data);
        toast.success(
          `Đã chuyển đơn #${order.orderCode} sang "${ORDER_STATUS_MAP[toStatus]?.label || toStatus}" và tự động nhắn tin thông báo khách`
        );
      } else {
        const { orderIds, toStatus } = confirmDialog;
        const res = await axiosClient.post('/admin/orders/bulk-status', {
          orderIds,
          status: toStatus,
          cancelReason: isCancel ? trimmedReason : undefined,
        });
        toast.success(res.data?.message || 'Cập nhật hàng loạt thành công');
        setSelectedIds([]);
        window.dispatchEvent(new CustomEvent('phonehub:admin-order-updated'));
        fetchOrders(false);
      }
      setConfirmDialog(null);
      setCancelReason('');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      fetchOrders(true);
    } finally {
      setConfirming(false);
    }
  };

  const openRefundModal = (order) => {
    setRefundDialog(order);
    setRefundTxCode('');
    setRefundNote('');
  };

  const executeConfirmRefund = async (e) => {
    e.preventDefault();
    if (!refundDialog) return;
    setRefunding(true);
    try {
      const res = await axiosClient.post(`/admin/orders/${refundDialog.id}/confirm-refund`, {
        refundTransactionCode: refundTxCode.trim() || undefined,
        note: refundNote.trim() || undefined,
      });
      syncOrderRow(res.data);
      toast.success(`Đã xác nhận hoàn tiền đơn #${refundDialog.orderCode} và thông báo cho khách hàng`);
      setRefundDialog(null);
      setRefundTxCode('');
      setRefundNote('');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      fetchOrders(true);
    } finally {
      setRefunding(false);
    }
  };

  const handleExportOrdersCsv = async () => {
    setExportingCsv(true);
    try {
      const res = await axiosClient.get('/admin/dashboard/export-orders', {
        params: { status: statusFilter || undefined },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `PhoneHub-Orders-${statusFilter || 'ALL'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Đã xuất báo cáo đơn hàng CSV');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xuất file CSV'));
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Xử lý đơn hàng</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Mỗi đơn hàng chỉ cho phép <strong>1 nhân viên nhận xử lý</strong> tại một thời điểm nhằm tránh thao tác trùng. Mọi thay đổi trạng thái đều yêu cầu xác nhận.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('');
                  setRefundFilterOnly(false);
                }}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  statusFilter === '' && !refundFilterOnly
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
                  onClick={() => {
                    setStatusFilter(status);
                    setRefundFilterOnly(false);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium ${
                    statusFilter === status && !refundFilterOnly
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {ORDER_STATUS_MAP[status].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !refundFilterOnly;
                setRefundFilterOnly(next);
                if (next && statusFilter && statusFilter !== 'CANCELLED') {
                  setStatusFilter('CANCELLED');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                refundFilterOnly
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              Chờ hoàn tiền ({pendingRefundCountInList})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              aria-label="Lọc theo người phụ trách"
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-slate-900 text-xs font-medium text-slate-700 outline-none"
            >
              <option value="ALL">Phụ trách: Tất cả</option>
              <option value="UNASSIGNED">Chưa ai nhận</option>
              <option value="MINE">Đơn tôi đang xử lý</option>
            </select>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã đơn, tên, SĐT, NV..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none"
              />
            </div>

            <button
              type="button"
              disabled={exportingCsv}
              onClick={handleExportOrdersCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              {exportingCsv ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Xuất CSV
            </button>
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
                onClick={() => openBulkStatusConfirm('SHIPPING')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium"
              >
                <Truck className="w-3.5 h-3.5" /> Chuyển Đang giao
              </button>
              <button
                type="button"
                onClick={() => openBulkStatusConfirm('COMPLETED')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành &amp; Kích hoạt IMEI
              </button>
              <button
                type="button"
                onClick={() => openBulkStatusConfirm('CANCELLED')}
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
                <th className="px-3 py-2.5">Người phụ trách</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={8} rows={5} />
              ) : visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Không có đơn hàng nào phù hợp
                  </td>
                </tr>
              ) : (
                visibleOrders.map((order) => {
                  const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.PENDING;
                  const terminal = isTerminal(order);
                  const mine = isOwnedByMe(order);
                  const other = isOwnedByOther(order);
                  const checked = selectedIds.includes(order.id);
                  const disableSelect = terminal || other;
                  const disableStatusEdit = terminal || !mine;
                  const isBusy = busyId === order.id;

                  return (
                    <tr
                      key={order.id}
                      className={`hover:bg-slate-50/70 ${checked ? 'bg-slate-50' : ''} ${
                        other && !terminal ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      <td className="pl-4 pr-2 py-3">
                        <button
                          type="button"
                          disabled={disableSelect}
                          onClick={() =>
                            setSelectedIds((prev) =>
                              prev.includes(order.id)
                                ? prev.filter((x) => x !== order.id)
                                : [...prev, order.id]
                            )
                          }
                          title={other ? `Đang do ${order.assignedToName} xử lý` : undefined}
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
                        <div className="flex flex-wrap items-center gap-1 mt-0.5">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              order.paid
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {order.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                          </span>
                          {order.refundStatus === 'PENDING_REFUND' && (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                              Chờ hoàn tiền
                            </span>
                          )}
                          {order.refundStatus === 'REFUNDED' && (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-900 border border-emerald-300">
                              Đã hoàn tiền
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {formatVND(order.totalAmount)}
                      </td>
                      <td className="px-3 py-3">
                        {terminal ? (
                          <span className="text-xs text-slate-500">
                            {order.assignedToName || '—'}
                          </span>
                        ) : !order.assignedToEmail ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleClaim(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Hand className="w-3 h-3" />
                            )}
                            Nhận xử lý
                          </button>
                        ) : mine ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium whitespace-nowrap">
                              Bạn đang xử lý
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRelease(order)}
                              title="Nhả đơn về hàng chờ cho nhân viên khác"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-600 text-[10px] font-medium"
                            >
                              <Undo2 className="w-3 h-3" /> Nhả
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium whitespace-nowrap">
                              <Lock className="w-3 h-3 shrink-0" />
                              {order.assignedToName}
                            </span>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRelease(order)}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-red-200 hover:bg-red-50 text-red-700 text-[10px] font-semibold"
                              >
                                Thu hồi
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {terminal ? (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${st.badgeClass}`}
                            >
                              {st.label}
                            </span>
                            {order.status === 'CANCELLED' && order.refundStatus === 'PENDING_REFUND' && (
                              <button
                                type="button"
                                disabled={!isSuperAdmin && other}
                                onClick={() => openRefundModal(order)}
                                className="flex items-center gap-1 px-2 py-1 rounded-md bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[10px] font-semibold whitespace-nowrap"
                              >
                                <RefreshCcw className="w-3 h-3" />
                                Xác nhận hoàn tiền
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <select
                              disabled={disableStatusEdit}
                              value={order.status}
                              onChange={(e) => openSingleStatusConfirm(order, e.target.value)}
                              title={
                                !mine
                                  ? other
                                    ? `Đang do ${order.assignedToName} xử lý`
                                    : 'Vui lòng nhấn "Nhận xử lý" trước khi đổi trạng thái'
                                  : 'Chọn trạng thái mới'
                              }
                              className={`px-2.5 py-1 rounded-md text-xs font-medium outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap min-w-[132px] ${st.badgeClass}`}
                            >
                              {(ALLOWED_NEXT_STATUSES[order.status] || [order.status]).map((s) => (
                                <option key={s} value={s} className="bg-white text-slate-800">
                                  {ORDER_STATUS_MAP[s].label}
                                </option>
                              ))}
                            </select>
                            {!order.assignedToEmail && (
                              <p className="text-[10px] text-slate-400">Nhận đơn để đổi trạng thái</p>
                            )}
                          </div>
                        )}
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

      {/* Order Detail Modal */}
      {selectedOrder && (() => {
        const modalTerminal = isTerminal(selectedOrder);
        const modalMine = isOwnedByMe(selectedOrder);
        const modalOther = isOwnedByOther(selectedOrder);
        const modalBusy = busyId === selectedOrder.id;
        return (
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
                {/* Assignment banner */}
                {!modalTerminal && (
                  <div
                    className={`px-3.5 py-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                      modalMine
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : modalOther
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium">
                      {modalOther ? (
                        <Lock className="w-4 h-4 shrink-0" />
                      ) : modalMine ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <Hand className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {modalMine
                          ? 'Bạn đang độc quyền phụ trách đơn hàng này.'
                          : modalOther
                          ? `Đơn hàng đang do ${selectedOrder.assignedToName} xử lý — bạn chỉ có quyền xem.`
                          : 'Đơn hàng chưa có nhân viên phụ trách.'}
                      </span>
                    </div>
                    {!selectedOrder.assignedToEmail && (
                      <button
                        type="button"
                        disabled={modalBusy}
                        onClick={() => handleClaim(selectedOrder)}
                        className="px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                      >
                        Nhận xử lý ngay
                      </button>
                    )}
                    {modalMine && (
                      <button
                        type="button"
                        disabled={modalBusy}
                        onClick={() => handleRelease(selectedOrder)}
                        className="px-2.5 py-1 rounded-md bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-semibold"
                      >
                        Nhả đơn
                      </button>
                    )}
                    {modalOther && isSuperAdmin && (
                      <button
                        type="button"
                        disabled={modalBusy}
                        onClick={() => handleRelease(selectedOrder)}
                        className="px-2.5 py-1 rounded-md bg-white border border-red-300 text-red-700 hover:bg-red-50 font-semibold"
                      >
                        Thu hồi quyền xử lý
                      </button>
                    )}
                  </div>
                )}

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

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Trạng thái:</span>
                    {modalTerminal ? (
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-md text-xs font-semibold ${
                          (ORDER_STATUS_MAP[selectedOrder.status] || ORDER_STATUS_MAP.PENDING).badgeClass
                        }`}
                      >
                        {(ORDER_STATUS_MAP[selectedOrder.status] || ORDER_STATUS_MAP.PENDING).label}
                      </span>
                    ) : (
                      <select
                        disabled={!modalMine}
                        value={selectedOrder.status}
                        onChange={(e) => openSingleStatusConfirm(selectedOrder, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {(ALLOWED_NEXT_STATUSES[selectedOrder.status] || [selectedOrder.status]).map((s) => (
                          <option key={s} value={s}>
                            {ORDER_STATUS_MAP[s].label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Tổng thanh toán</p>
                    <p className="text-lg font-semibold text-slate-900 tabular-nums">
                      {formatVND(selectedOrder.totalAmount)}
                    </p>
                  </div>
                </div>

                {/* Cancellation & Refund Details */}
                {selectedOrder.status === 'CANCELLED' && (
                  <div className="rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-xs space-y-2">
                    <div className="space-y-0.5 text-red-800">
                      <p className="font-semibold">
                        Thông tin hủy đơn
                        {selectedOrder.cancelledAt ? ` • ${formatDateTime(selectedOrder.cancelledAt)}` : ''}
                      </p>
                      <p>
                        Người hủy: <strong>{selectedOrder.cancelledBy || '—'}</strong>
                      </p>
                      <p>
                        Lý do hủy: <strong>{selectedOrder.cancelReason || 'Không có lý do ghi nhận'}</strong>
                      </p>
                    </div>
                    {selectedOrder.refundStatus === 'PENDING_REFUND' && (
                      <div className="pt-2 border-t border-red-200/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-amber-900">
                          <span className="font-semibold">Trạng thái hoàn tiền: Chờ hoàn tiền</span>{' '}
                          ({formatVND(selectedOrder.refundAmount > 0 ? selectedOrder.refundAmount : selectedOrder.totalAmount)})
                        </div>
                        <button
                          type="button"
                          disabled={!isSuperAdmin && modalOther}
                          onClick={() => openRefundModal(selectedOrder)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold"
                        >
                          <RefreshCcw className="w-3.5 h-3.5" />
                          Xác nhận đã hoàn tiền
                        </button>
                      </div>
                    )}
                    {selectedOrder.refundStatus === 'REFUNDED' && (
                      <div className="pt-2 border-t border-red-200/80 text-emerald-800 space-y-0.5">
                        <p className="font-semibold">
                          Đã hoàn tiền {formatVND(selectedOrder.refundAmount > 0 ? selectedOrder.refundAmount : selectedOrder.totalAmount)}
                        </p>
                        <p>
                          Mã giao dịch: <strong className="font-mono">{selectedOrder.refundTransactionCode || '—'}</strong>
                        </p>
                        <p>
                          Người xác nhận: <strong>{selectedOrder.refundedBy || '—'}</strong>
                          {selectedOrder.refundedAt ? ` • ${formatDateTime(selectedOrder.refundedAt)}` : ''}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Status Change Confirmation Modal (Single & Bulk) */}
      {confirmDialog && (() => {
        const consequence = getStatusConsequence(confirmDialog.toStatus);
        const toMeta = ORDER_STATUS_MAP[confirmDialog.toStatus] || ORDER_STATUS_MAP.PENDING;
        const fromMeta = confirmDialog.fromStatus
          ? ORDER_STATUS_MAP[confirmDialog.fromStatus]
          : null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60">
            <div className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Xác nhận thay đổi trạng thái đơn hàng
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => setConfirmDialog(null)}
                  className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                {confirmDialog.mode === 'single' ? (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        #{confirmDialog.order.orderCode}
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatVND(confirmDialog.order.totalAmount)}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Khách hàng: <strong>{confirmDialog.order.shippingName}</strong> ({confirmDialog.order.shippingPhone})
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-700">
                      Áp dụng cập nhật trạng thái cho{' '}
                      <strong className="text-slate-900 tabular-nums">
                        {confirmDialog.orderIds.length} đơn hàng
                      </strong>{' '}
                      đã chọn.
                    </p>
                  </div>
                )}

                {/* Visual status transition */}
                <div className="flex items-center justify-center gap-3 py-1">
                  {fromMeta && (
                    <>
                      <span className={`px-2.5 py-1 rounded-md font-medium ${fromMeta.badgeClass}`}>
                        {fromMeta.label}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </>
                  )}
                  <span className={`px-2.5 py-1 rounded-md font-semibold ${toMeta.badgeClass}`}>
                    {toMeta.label}
                  </span>
                </div>

                {/* Consequence warning */}
                <div className={`p-3 rounded-lg border leading-relaxed ${consequence.tone}`}>
                  {consequence.text}
                </div>

                {/* Mandatory Cancel Reason & Paid Refund Alert */}
                {confirmDialog.toStatus === 'CANCELLED' && (
                  <div className="space-y-3">
                    {((confirmDialog.mode === 'single' && confirmDialog.order.paid) ||
                      (confirmDialog.mode === 'bulk' && confirmDialog.paidCount > 0)) && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 leading-relaxed flex items-start gap-2">
                        <RefreshCcw className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>
                          {confirmDialog.mode === 'single' ? (
                            <>
                              Đơn hàng đã thanh toán <strong>{formatVND(confirmDialog.order.totalAmount)}</strong> — sau khi hủy sẽ tự động chuyển sang trạng thái <strong>Chờ hoàn tiền (PENDING_REFUND)</strong>.
                            </>
                          ) : (
                            <>
                              Có <strong>{confirmDialog.paidCount}</strong> đơn đã thanh toán trong danh sách chọn — sẽ tự động chuyển sang trạng thái <strong>Chờ hoàn tiền (PENDING_REFUND)</strong>.
                            </>
                          )}
                        </span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-700">Chọn nhanh lý do hủy:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {STAFF_CANCEL_REASONS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCancelReason(preset)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                              cancelReason === preset
                                ? 'bg-red-50 border-red-400 text-red-700'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Lý do hủy đơn (bắt buộc) *
                      </label>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Nhập lý do hủy đơn (tối thiểu 3 ký tự)..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-red-500 text-xs outline-none resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={
                    confirming ||
                    (confirmDialog.toStatus === 'CANCELLED' && cancelReason.trim().length < 3)
                  }
                  onClick={executeConfirmedStatusChange}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 ${
                    confirmDialog.toStatus === 'CANCELLED'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {confirming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Xác nhận cập nhật
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirm Refund Modal */}
      {refundDialog && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60">
          <form
            onSubmit={executeConfirmRefund}
            className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCcw className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Xác nhận đã hoàn tiền
                </h3>
              </div>
              <button
                type="button"
                disabled={refunding}
                onClick={() => setRefundDialog(null)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-slate-900">
                    #{refundDialog.orderCode}
                  </span>
                  <span className="font-semibold text-amber-900 tabular-nums">
                    {formatVND(refundDialog.refundAmount > 0 ? refundDialog.refundAmount : refundDialog.totalAmount)}
                  </span>
                </div>
                <p className="text-amber-800">
                  Khách hàng: <strong>{refundDialog.shippingName}</strong> ({refundDialog.shippingPhone})
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mã giao dịch hoàn tiền (tùy chọn)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={refundTxCode}
                  onChange={(e) => setRefundTxCode(e.target.value)}
                  placeholder={`Mặc định: RF-${refundDialog.orderCode}`}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 text-xs font-mono outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Ghi chú kế toán (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={refundNote}
                  onChange={(e) => setRefundNote(e.target.value)}
                  placeholder="VD: Đã chuyển khoản hoàn tiền qua Vietcombank..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 text-xs outline-none resize-none"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={refunding}
                onClick={() => setRefundDialog(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={refunding}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {refunding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Xác nhận đã hoàn tiền
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
