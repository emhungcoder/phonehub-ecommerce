import { useMemo, useState } from 'react';
import { Search, X, Loader2, ExternalLink } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, formatVND, getApiErrorMessage } from '../../utils/format';

const TRADE_IN_STATUS_META = {
  PENDING: { label: 'Chờ tiếp nhận', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  INSPECTING: { label: 'Đang thẩm định', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  APPROVED: { label: 'Đã duyệt báo giá', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  COMPLETED: { label: 'Hoàn tất lên đời', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const RMA_STATUS_META = {
  REQUESTED: { label: 'Mới tiếp nhận', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  APPROVED: { label: 'Đã duyệt', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  PROCESSING: { label: 'Đang xử lý', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  RESOLVED: { label: 'Hoàn tất', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const RMA_NEXT_OPTIONS = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PROCESSING', 'RESOLVED', 'REJECTED'],
  PROCESSING: ['RESOLVED', 'REJECTED'],
  RESOLVED: [],
  REJECTED: [],
};

export function AdminTradeInsTab({ items, onUpdated }) {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [nextStatus, setNextStatus] = useState('INSPECTING');
  const [quotedValue, setQuotedValue] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.requestCode?.toLowerCase().includes(q) ||
        t.customerName?.toLowerCase().includes(q) ||
        t.customerPhone?.toLowerCase().includes(q) ||
        t.deviceModel?.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, search]);

  const openModal = (item) => {
    setEditing(item);
    setNextStatus(item.status === 'PENDING' ? 'INSPECTING' : item.status);
    setQuotedValue(String(item.finalQuotedValue ?? item.totalTradeInValue ?? ''));
    setAdminNote(item.adminNote || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await axiosClient.patch(`/admin/trade-ins/${editing.id}/status`, {
        status: nextStatus,
        finalQuotedValue: quotedValue ? Number(quotedValue) : null,
        adminNote: adminNote.trim() || null,
      });
      onUpdated(res.data);
      toast.success(`Đã cập nhật phiếu thu cũ #${editing.requestCode} và báo tin nhắn khách`);
      setEditing(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          {['ALL', 'PENDING', 'INSPECTING', 'APPROVED', 'COMPLETED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-md font-medium ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {st === 'ALL' ? 'Tất cả' : TRADE_IN_STATUS_META[st]?.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã phiếu, máy, SĐT..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-slate-900"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
            <tr>
              <th className="px-4 py-2.5">Mã phiếu</th>
              <th className="px-3 py-2.5">Khách hàng</th>
              <th className="px-3 py-2.5">Máy cũ / Lên đời</th>
              <th className="px-3 py-2.5 text-right">Ước tính / Duyệt</th>
              <th className="px-3 py-2.5">Trạng thái</th>
              <th className="px-4 py-2.5 text-right">Xử lý</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                  Chưa có phiếu thu cũ đổi mới nào phù hợp
                </td>
              </tr>
            ) : (
              filtered.map((t) => {
                const st = TRADE_IN_STATUS_META[t.status] || TRADE_IN_STATUS_META.PENDING;
                const terminal = t.status === 'COMPLETED' || t.status === 'REJECTED';
                return (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-slate-900">{t.requestCode}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(t.createdAt)}</p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-medium text-slate-900">{t.customerName}</p>
                      <p className="text-[11px] text-slate-500">{t.customerPhone}</p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-medium text-slate-900">
                        {t.deviceModel} ({t.storage})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {t.batteryHealth} • {t.appearanceCondition}
                        {t.targetProductName ? ` → ${t.targetProductName}` : ''}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right text-xs tabular-nums">
                      <p className="font-semibold text-slate-900">
                        {formatVND(t.finalQuotedValue != null ? t.finalQuotedValue : t.totalTradeInValue)}
                      </p>
                      {t.upgradeBonus > 0 && (
                        <p className="text-[10px] text-emerald-700">+{formatVND(t.upgradeBonus)} trợ giá</p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {terminal ? (
                        <span className="text-[11px] text-slate-400">{t.handledBy || 'Hoàn tất'}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openModal(t)}
                          className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                        >
                          Cập nhật
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form onSubmit={handleSave} className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 font-mono">
                Cập nhật #{editing.requestCode}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Trạng thái mới</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white outline-none"
                >
                  {['PENDING', 'INSPECTING', 'APPROVED', 'COMPLETED', 'REJECTED'].map((s) => (
                    <option key={s} value={s}>{TRADE_IN_STATUS_META[s].label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Giá duyệt cuối cùng (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={quotedValue}
                  onChange={(e) => setQuotedValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ghi chú gửi khách</label>
                <textarea
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="VD: Mời khách mang máy tới chi nhánh Q1 để kiểm tra..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none resize-none"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold">
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Lưu &amp; Báo khách
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminRmaTab({ items, onUpdated }) {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [nextStatus, setNextStatus] = useState('APPROVED');
  const [adminNote, setAdminNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.rmaCode?.toLowerCase().includes(q) ||
        r.orderCode?.toLowerCase().includes(q) ||
        r.productName?.toLowerCase().includes(q) ||
        r.imei?.toLowerCase().includes(q) ||
        r.customerName?.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, search]);

  const openModal = (item) => {
    const allowed = RMA_NEXT_OPTIONS[item.status] || [];
    setEditing(item);
    setNextStatus(allowed[0] || item.status);
    setAdminNote(item.adminNote || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await axiosClient.patch(`/admin/rma/${editing.id}/status`, {
        status: nextStatus,
        adminNote: adminNote.trim() || null,
      });
      onUpdated(res.data);
      toast.success(`Đã cập nhật phiếu RMA #${editing.rmaCode} và gửi thông báo khách`);
      setEditing(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          {['ALL', 'REQUESTED', 'APPROVED', 'PROCESSING', 'RESOLVED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-md font-medium ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {st === 'ALL' ? 'Tất cả' : RMA_STATUS_META[st]?.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm RMA, đơn, IMEI, tên..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-slate-900"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
            <tr>
              <th className="px-4 py-2.5">Mã RMA</th>
              <th className="px-3 py-2.5">Đơn / Sản phẩm</th>
              <th className="px-3 py-2.5">Loại &amp; Lý do</th>
              <th className="px-3 py-2.5">Ảnh lỗi</th>
              <th className="px-3 py-2.5">Trạng thái</th>
              <th className="px-4 py-2.5 text-right">Xử lý</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                  Chưa có yêu cầu đổi trả / bảo hành nào phù hợp
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const st = RMA_STATUS_META[r.status] || RMA_STATUS_META.REQUESTED;
                const allowed = RMA_NEXT_OPTIONS[r.status] || [];
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-slate-900">{r.rmaCode}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(r.createdAt)}</p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-medium text-slate-900">{r.productName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        #{r.orderCode}{r.imei ? ` • ${r.imei}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-400">{r.customerName}</p>
                    </td>
                    <td className="px-3 py-3 text-xs max-w-[260px]">
                      <span className="inline-block mb-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                        {r.requestType === 'RETURN_7D' ? 'Đổi trả 7 ngày' : 'Bảo hành kỹ thuật'}
                      </span>
                      <p className="text-slate-700">{r.reason}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex gap-1">
                        {(r.evidenceImages || []).map((url, idx) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="relative group w-9 h-9 rounded border border-slate-200 overflow-hidden bg-slate-50 block"
                            title={`Xem ảnh ${idx + 1}`}
                          >
                            <img src={url} alt="" className="w-full h-full object-cover" />
                            <ExternalLink className="w-3 h-3 text-white absolute inset-0 m-auto opacity-0 group-hover:opacity-100 drop-shadow" />
                          </a>
                        ))}
                        {(!r.evidenceImages || r.evidenceImages.length === 0) && (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {allowed.length === 0 ? (
                        <span className="text-[11px] text-slate-400">{r.handledBy || 'Đã đóng'}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openModal(r)}
                          className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                        >
                          Xử lý
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form onSubmit={handleSave} className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 font-mono">
                Xử lý RMA #{editing.rmaCode}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chuyển trạng thái</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white outline-none"
                >
                  {(RMA_NEXT_OPTIONS[editing.status] || []).map((s) => (
                    <option key={s} value={s}>{RMA_STATUS_META[s].label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phản hồi cho khách</label>
                <textarea
                  rows={3}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="VD: Đã duyệt bảo hành, mời gửi máy tới trung tâm PhoneHub..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none resize-none"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold">
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Lưu &amp; Báo khách
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
