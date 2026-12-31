import { useEffect, useMemo, useState } from 'react';
import {
  Store,
  ShieldCheck,
  Search,
  CheckCircle2,
  RefreshCw,
  ArrowUpDown,
  RotateCcw,
  Repeat2,
  Wrench,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import { AdminTradeInsTab, AdminRmaTab } from '../../components/admin/AdminOperationsAfterSalesTabs';
import { formatDateTime, getApiErrorMessage } from '../../utils/format';

const RES_STATUS_MAP = {
  ACTIVE: { label: 'Đang giữ (24h)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  COMPLETED: { label: 'Đã nhận máy', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EXPIRED: { label: 'Quá hạn (tự hủy)', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
  CANCELLED: { label: 'Khách đã hủy', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const WAR_STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'ACTIVE', label: 'Còn bảo hành' },
  { value: 'EXPIRING_SOON', label: 'Sắp hết hạn (≤30 ngày)' },
  { value: 'EXPIRED', label: 'Đã hết hạn' },
];

const RES_SORT_OPTIONS = [
  { value: 'created_desc', label: 'Mới tạo nhất' },
  { value: 'expires_asc', label: 'Sắp hết hạn trước' },
  { value: 'created_asc', label: 'Cũ nhất trước' },
  { value: 'quantity_desc', label: 'Số lượng giảm dần' },
  { value: 'product_asc', label: 'Sản phẩm A → Z' },
];

const WAR_SORT_OPTIONS = [
  { value: 'activated_desc', label: 'Kích hoạt mới nhất' },
  { value: 'expires_asc', label: 'Sắp hết bảo hành trước' },
  { value: 'expires_desc', label: 'Còn bảo hành lâu nhất' },
  { value: 'activated_asc', label: 'Kích hoạt cũ nhất' },
  { value: 'product_asc', label: 'Sản phẩm A → Z' },
];

function toTimestamp(iso) {
  if (!iso) return 0;
  const ts = new Date(iso).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function isWarrantyActive(w) {
  return w.status === 'ACTIVE' && Number(w.remainingDays ?? 1) > 0;
}

function isWarrantyExpiringSoon(w) {
  const days = Number(w.remainingDays ?? 0);
  return w.status === 'ACTIVE' && days > 0 && days <= 30;
}

function isWarrantyExpired(w) {
  return w.status !== 'ACTIVE' || Number(w.remainingDays ?? 0) <= 0;
}

export default function AdminOperationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('RESERVATIONS'); // RESERVATIONS | WARRANTIES
  const [reservations, setReservations] = useState([]);
  const [warranties, setWarranties] = useState([]);
  const [tradeIns, setTradeIns] = useState([]);
  const [rmas, setRmas] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [completingId, setCompletingId] = useState(null);

  // Separate filter & sort state per tab so switching preserves context
  const [resStatusFilter, setResStatusFilter] = useState('ALL');
  const [resBranchFilter, setResBranchFilter] = useState('');
  const [resSearch, setResSearch] = useState('');
  const [resSort, setResSort] = useState('created_desc');

  const [warStatusFilter, setWarStatusFilter] = useState('ALL');
  const [warProductFilter, setWarProductFilter] = useState('');
  const [warSearch, setWarSearch] = useState('');
  const [warSort, setWarSort] = useState('activated_desc');

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, wRes, bRes, tiRes, rmaRes] = await Promise.all([
        axiosClient.get('/admin/reservations'),
        axiosClient.get('/admin/warranties'),
        axiosClient.get('/branches').catch(() => ({ data: [] })),
        axiosClient.get('/admin/trade-ins').catch(() => ({ data: [] })),
        axiosClient.get('/admin/rma').catch(() => ({ data: [] })),
      ]);
      setReservations(rRes.data || []);
      setWarranties(wRes.data || []);
      setBranches(bRes.data || []);
      setTradeIns(tiRes.data || []);
      setRmas(rmaRes.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCompleteReservation = async (resItem) => {
    if (!window.confirm(`Xác nhận khách đã đến nhận phiếu ${resItem.reservationCode}?`)) return;
    setCompletingId(resItem.id);
    try {
      const res = await axiosClient.patch(`/admin/reservations/${resItem.id}/complete`);
      setReservations((prev) => prev.map((r) => (r.id === resItem.id ? res.data : r)));
      toast.success(`Đã hoàn tất phiếu giữ hàng ${resItem.reservationCode}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCompletingId(null);
    }
  };

  // Branch options for Reservations dropdown
  const branchOptions = useMemo(() => {
    if (branches.length > 0) {
      return branches.map((b) => ({
        value: String(b.id),
        label: b.city ? `${b.name} (${b.city})` : b.name,
      }));
    }
    const seen = new Set();
    const fallback = [];
    reservations.forEach((r) => {
      if (r.branchName && !seen.has(r.branchName)) {
        seen.add(r.branchName);
        fallback.push({
          value: r.branchId != null ? String(r.branchId) : r.branchName,
          label: r.branchName,
        });
      }
    });
    return fallback.sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [branches, reservations]);

  // Unique product options for Warranties dropdown
  const warrantyProductOptions = useMemo(() => {
    const names = new Set();
    warranties.forEach((w) => {
      if (w.productName) names.add(w.productName);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [warranties]);

  // Live counts for KPI strip & status pills
  const resCounts = useMemo(() => {
    const counts = { ALL: reservations.length, ACTIVE: 0, COMPLETED: 0, EXPIRED: 0, CANCELLED: 0 };
    reservations.forEach((r) => {
      if (counts[r.status] !== undefined) counts[r.status] += 1;
    });
    return counts;
  }, [reservations]);

  const warCounts = useMemo(() => {
    let active = 0;
    let expiringSoon = 0;
    let expired = 0;
    warranties.forEach((w) => {
      if (isWarrantyExpired(w)) {
        expired += 1;
      } else {
        active += 1;
        if (isWarrantyExpiringSoon(w)) expiringSoon += 1;
      }
    });
    return {
      ALL: warranties.length,
      ACTIVE: active,
      EXPIRING_SOON: expiringSoon,
      EXPIRED: expired,
    };
  }, [warranties]);

  const filteredReservations = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    const list = reservations.filter((r) => {
      if (resStatusFilter !== 'ALL' && r.status !== resStatusFilter) return false;
      if (
        resBranchFilter &&
        String(r.branchId) !== resBranchFilter &&
        r.branchName !== resBranchFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.reservationCode?.toLowerCase().includes(q) ||
        r.productName?.toLowerCase().includes(q) ||
        r.branchName?.toLowerCase().includes(q) ||
        r.customerName?.toLowerCase().includes(q) ||
        r.customerPhone?.toLowerCase().includes(q) ||
        r.color?.toLowerCase().includes(q) ||
        r.storage?.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (resSort) {
        case 'expires_asc': {
          const ta = toTimestamp(a.expiresAt) || Number.MAX_SAFE_INTEGER;
          const tb = toTimestamp(b.expiresAt) || Number.MAX_SAFE_INTEGER;
          return ta - tb;
        }
        case 'created_asc':
          return toTimestamp(a.createdAt) - toTimestamp(b.createdAt);
        case 'quantity_desc':
          return Number(b.quantity || 0) - Number(a.quantity || 0);
        case 'product_asc':
          return (a.productName || '').localeCompare(b.productName || '', 'vi');
        case 'created_desc':
        default:
          return toTimestamp(b.createdAt) - toTimestamp(a.createdAt);
      }
    });
    return sorted;
  }, [reservations, resStatusFilter, resBranchFilter, resSearch, resSort]);

  const filteredWarranties = useMemo(() => {
    const q = warSearch.trim().toLowerCase();
    const list = warranties.filter((w) => {
      if (warStatusFilter === 'ACTIVE' && !isWarrantyActive(w)) return false;
      if (warStatusFilter === 'EXPIRING_SOON' && !isWarrantyExpiringSoon(w)) return false;
      if (warStatusFilter === 'EXPIRED' && !isWarrantyExpired(w)) return false;
      if (warProductFilter && w.productName !== warProductFilter) return false;
      if (!q) return true;
      return (
        w.imei?.toLowerCase().includes(q) ||
        w.orderCode?.toLowerCase().includes(q) ||
        w.productName?.toLowerCase().includes(q) ||
        w.customerName?.toLowerCase().includes(q) ||
        w.customerPhone?.toLowerCase().includes(q) ||
        w.color?.toLowerCase().includes(q) ||
        w.storage?.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (warSort) {
        case 'expires_asc': {
          const ta = toTimestamp(a.expiresAt) || Number.MAX_SAFE_INTEGER;
          const tb = toTimestamp(b.expiresAt) || Number.MAX_SAFE_INTEGER;
          return ta - tb;
        }
        case 'expires_desc':
          return Number(b.remainingDays ?? -1) - Number(a.remainingDays ?? -1)
            || toTimestamp(b.expiresAt) - toTimestamp(a.expiresAt);
        case 'activated_asc':
          return toTimestamp(a.activatedAt) - toTimestamp(b.activatedAt);
        case 'product_asc':
          return (a.productName || '').localeCompare(b.productName || '', 'vi');
        case 'activated_desc':
        default:
          return toTimestamp(b.activatedAt) - toTimestamp(a.activatedAt);
      }
    });
    return sorted;
  }, [warranties, warStatusFilter, warProductFilter, warSearch, warSort]);

  const hasResFilters =
    resStatusFilter !== 'ALL' ||
    resBranchFilter !== '' ||
    resSearch.trim() !== '' ||
    resSort !== 'created_desc';

  const hasWarFilters =
    warStatusFilter !== 'ALL' ||
    warProductFilter !== '' ||
    warSearch.trim() !== '' ||
    warSort !== 'activated_desc';

  const resetResFilters = () => {
    setResStatusFilter('ALL');
    setResBranchFilter('');
    setResSearch('');
    setResSort('created_desc');
  };

  const resetWarFilters = () => {
    setWarStatusFilter('ALL');
    setWarProductFilter('');
    setWarSearch('');
    setWarSort('activated_desc');
  };

  const nowMs = Date.now();
  const fourHoursMs = 4 * 60 * 60 * 1000;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Vận hành &amp; Hậu mãi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Xử lý phiếu giữ hàng 24h, bảo hành IMEI, thu cũ đổi mới và yêu cầu đổi trả / RMA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('RESERVATIONS')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'RESERVATIONS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              Giữ hàng ({resCounts.ACTIVE})
            </button>
            <button
              type="button"
              onClick={() => setTab('WARRANTIES')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'WARRANTIES' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Bảo hành ({warCounts.ALL})
            </button>
            <button
              type="button"
              onClick={() => setTab('TRADE_INS')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'TRADE_INS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Repeat2 className="w-3.5 h-3.5" />
              Thu cũ ({tradeIns.filter((t) => t.status === 'PENDING').length})
            </button>
            <button
              type="button"
              onClick={() => setTab('RMA')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'RMA' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              RMA ({rmas.filter((r) => r.status === 'REQUESTED').length})
            </button>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Làm mới"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {tab === 'TRADE_INS' && (
        <AdminTradeInsTab
          items={tradeIns}
          onUpdated={(updated) => setTradeIns((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))}
        />
      )}

      {tab === 'RMA' && (
        <AdminRmaTab
          items={rmas}
          onUpdated={(updated) => setRmas((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))}
        />
      )}

      {(tab === 'RESERVATIONS' || tab === 'WARRANTIES') && (
      <>
      {/* 4-Card Mini KPI Strip */}
      {tab === 'RESERVATIONS' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Tổng phiếu giữ hàng</p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">{resCounts.ALL}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-amber-700">Đang giữ (24h)</p>
            <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">{resCounts.ACTIVE}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-emerald-700">Đã nhận máy</p>
            <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">{resCounts.COMPLETED}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Quá hạn / Hủy</p>
            <p className="text-xl font-semibold text-slate-700 mt-1 tabular-nums">
              {resCounts.EXPIRED + resCounts.CANCELLED}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Tổng thiết bị IMEI</p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">{warCounts.ALL}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-emerald-700">Còn bảo hành</p>
            <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">{warCounts.ACTIVE}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-amber-700">Sắp hết hạn (≤30 ngày)</p>
            <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">{warCounts.EXPIRING_SOON}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Đã hết hạn</p>
            <p className="text-xl font-semibold text-slate-700 mt-1 tabular-nums">{warCounts.EXPIRED}</p>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Filter & Sort Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 space-y-2.5">
          {/* Row 1: Status Pills + Reset Button */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {tab === 'RESERVATIONS' ? (
              <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {['ALL', 'ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setResStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md font-medium tabular-nums transition-colors ${
                      resStatusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {st === 'ALL' ? 'Tất cả' : RES_STATUS_MAP[st]?.label} ({resCounts[st] ?? 0})
                  </button>
                ))}
              </div>
            ) : (
              <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {WAR_STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setWarStatusFilter(opt.value)}
                    className={`px-2.5 py-1 rounded-md font-medium tabular-nums transition-colors ${
                      warStatusFilter === opt.value
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt.label} ({warCounts[opt.value] ?? 0})
                  </button>
                ))}
              </div>
            )}

            {tab === 'RESERVATIONS'
              ? hasResFilters && (
                  <button
                    type="button"
                    onClick={resetResFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Xóa lọc
                  </button>
                )
              : hasWarFilters && (
                  <button
                    type="button"
                    onClick={resetWarFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Xóa lọc
                  </button>
                )}
          </div>

          {/* Row 2: Search + Secondary Filter + Sort + Visible Count */}
          {tab === 'RESERVATIONS' ? (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={resSearch}
                    onChange={(e) => setResSearch(e.target.value)}
                    placeholder="Tìm mã phiếu, chi nhánh, khách, màu..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none"
                  />
                </div>

                <select
                  value={resBranchFilter}
                  onChange={(e) => setResBranchFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-slate-900 text-xs font-medium text-slate-700 outline-none"
                >
                  <option value="">Tất cả chi nhánh</option>
                  {branchOptions.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    value={resSort}
                    onChange={(e) => setResSort(e.target.value)}
                    aria-label="Sắp xếp phiếu giữ hàng"
                    className="bg-transparent font-medium outline-none cursor-pointer pr-1"
                  >
                    {RES_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-[11px] font-medium text-slate-500 tabular-nums whitespace-nowrap">
                Hiển thị <span className="font-semibold text-slate-900">{filteredReservations.length}</span> / {reservations.length} phiếu
              </p>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={warSearch}
                    onChange={(e) => setWarSearch(e.target.value)}
                    placeholder="Tìm IMEI, mã đơn, SĐT, máy, màu..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none"
                  />
                </div>

                <select
                  value={warProductFilter}
                  onChange={(e) => setWarProductFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-slate-900 text-xs font-medium text-slate-700 outline-none max-w-[240px]"
                >
                  <option value="">Tất cả sản phẩm</option>
                  {warrantyProductOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    value={warSort}
                    onChange={(e) => setWarSort(e.target.value)}
                    aria-label="Sắp xếp bảo hành IMEI"
                    className="bg-transparent font-medium outline-none cursor-pointer pr-1"
                  >
                    {WAR_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-[11px] font-medium text-slate-500 tabular-nums whitespace-nowrap">
                Hiển thị <span className="font-semibold text-slate-900">{filteredWarranties.length}</span> / {warranties.length} thiết bị
              </p>
            </div>
          )}
        </div>

        {/* Table Content */}
        {tab === 'RESERVATIONS' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Mã phiếu</th>
                  <th className="px-3 py-2.5">Khách hàng</th>
                  <th className="px-3 py-2.5">Sản phẩm &amp; Chi nhánh</th>
                  <th className="px-3 py-2.5">Hạn giữ (24h)</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableRowSkeleton cols={6} rows={4} />
                ) : filteredReservations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">
                      {hasResFilters
                        ? 'Không có phiếu giữ hàng phù hợp với bộ lọc hiện tại'
                        : 'Chưa có phiếu giữ hàng nào'}
                    </td>
                  </tr>
                ) : (
                  filteredReservations.map((r) => {
                    const st = RES_STATUS_MAP[r.status] || RES_STATUS_MAP.ACTIVE;
                    const variantLabel = [r.color, r.storage].filter(Boolean).join(' • ');
                    const expiresTs = toTimestamp(r.expiresAt);
                    const expiringUrgent =
                      r.status === 'ACTIVE' && expiresTs > 0 && expiresTs - nowMs <= fourHoursMs;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          {r.reservationCode}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <p className="font-medium text-slate-900">{r.customerName || 'Khách hàng'}</p>
                          <p className="text-[11px] text-slate-400">{r.customerPhone || '—'}</p>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <p className="font-medium text-slate-900">
                            {r.productName}{' '}
                            <span className="text-slate-400 tabular-nums">×{r.quantity}</span>
                          </p>
                          {variantLabel && (
                            <p className="text-[11px] text-slate-500">{variantLabel}</p>
                          )}
                          <p className="text-[11px] text-slate-400">{r.branchName}</p>
                        </td>
                        <td className="px-3 py-3 text-xs tabular-nums">
                          <p className={expiringUrgent ? 'text-red-600 font-semibold' : 'text-slate-700 font-medium'}>
                            {formatDateTime(r.expiresAt)}
                          </p>
                          {r.createdAt && (
                            <p className="text-[11px] text-slate-400">
                              Tạo lúc {formatDateTime(r.createdAt)}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${st.cls}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {r.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              disabled={completingId === r.id}
                              onClick={() => handleCompleteReservation(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận đã lấy
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Mã IMEI</th>
                  <th className="px-3 py-2.5">Sản phẩm</th>
                  <th className="px-3 py-2.5">Khách hàng / Đơn</th>
                  <th className="px-3 py-2.5">Kích hoạt</th>
                  <th className="px-3 py-2.5">Hết hạn (12 tháng)</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableRowSkeleton cols={6} rows={4} />
                ) : filteredWarranties.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">
                      {hasWarFilters
                        ? 'Không có thiết bị bảo hành phù hợp với bộ lọc hiện tại'
                        : 'Chưa có thiết bị bảo hành IMEI nào'}
                    </td>
                  </tr>
                ) : (
                  filteredWarranties.map((w) => {
                    const variantLabel = [w.color, w.storage].filter(Boolean).join(' • ');
                    const expired = isWarrantyExpired(w);
                    const expiringSoon = isWarrantyExpiringSoon(w);
                    const days = Number(w.remainingDays ?? 0);
                    return (
                      <tr key={w.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          {w.imei}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <p className="font-medium text-slate-900">{w.productName}</p>
                          {variantLabel && (
                            <p className="text-[11px] text-slate-500">{variantLabel}</p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <p className="font-medium text-slate-800">{w.customerName}</p>
                          <p className="text-[11px] text-slate-400 font-mono">
                            {w.orderCode} • {w.customerPhone}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500 tabular-nums">
                          {formatDateTime(w.activatedAt)}
                        </td>
                        <td className="px-3 py-3 text-xs tabular-nums">
                          <p className="text-slate-700 font-medium">{formatDateTime(w.expiresAt)}</p>
                          <span
                            className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              expired
                                ? 'bg-slate-100 text-slate-500'
                                : expiringSoon
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {expired ? 'Đã hết hạn' : `Còn ${days} ngày`}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${
                              expired
                                ? 'bg-slate-100 text-slate-500 border-slate-200'
                                : expiringSoon
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {expired ? 'Hết hạn' : expiringSoon ? 'Sắp hết hạn' : 'Còn bảo hành'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
