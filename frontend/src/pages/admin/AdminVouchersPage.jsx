import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2, Eye, EyeOff } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import { formatDateTime, formatVND, getApiErrorMessage } from '../../utils/format';

const TIER_LABELS = {
  MEMBER: 'Mọi thành viên',
  SILVER: 'Bạc trở lên',
  GOLD: 'Vàng trở lên',
  DIAMOND: 'Kim Cương',
};

const defaultExpiry = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 3);
  return d.toISOString().slice(0, 16);
};

const EMPTY_FORM = {
  code: '',
  description: '',
  discountType: 'FIXED',
  discountValue: '500000',
  minOrderAmount: '5000000',
  maxDiscountAmount: '',
  minTier: 'MEMBER',
  usageLimit: '200',
  expiresAt: defaultExpiry(),
  active: true,
};

export default function AdminVouchersPage() {
  const toast = useToast();
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchVouchers = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/vouchers');
      setVouchers(res.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, expiresAt: defaultExpiry() });
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditingId(v.id);
    setForm({
      code: v.code,
      description: v.description || '',
      discountType: v.discountType || 'FIXED',
      discountValue: String(v.discountValue ?? ''),
      minOrderAmount: String(v.minOrderAmount ?? 0),
      maxDiscountAmount: v.maxDiscountAmount != null ? String(v.maxDiscountAmount) : '',
      minTier: v.minTier || 'MEMBER',
      usageLimit: String(v.usageLimit ?? 100),
      expiresAt: v.expiresAt ? v.expiresAt.slice(0, 16) : defaultExpiry(),
      active: Boolean(v.active),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount || 0),
        maxDiscountAmount:
          form.discountType === 'PERCENT' && form.maxDiscountAmount
            ? Number(form.maxDiscountAmount)
            : null,
        minTier: form.minTier,
        usageLimit: Number(form.usageLimit),
        expiresAt: form.expiresAt.length === 16 ? `${form.expiresAt}:00` : form.expiresAt,
        active: Boolean(form.active),
      };

      if (editingId) {
        await axiosClient.put(`/admin/vouchers/${editingId}`, payload);
        toast.success('Đã cập nhật mã giảm giá');
      } else {
        await axiosClient.post('/admin/vouchers', payload);
        toast.success('Đã tạo mã giảm giá mới');
      }
      setModalOpen(false);
      fetchVouchers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (v) => {
    try {
      const res = await axiosClient.patch(`/admin/vouchers/${v.id}/toggle-active`);
      setVouchers((prev) => prev.map((x) => (x.id === v.id ? res.data : x)));
      toast.success(res.data.active ? `Đã bật mã ${v.code}` : `Đã tạm khóa mã ${v.code}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (v) => {
    if (!window.confirm(`Xác nhận xóa mã giảm giá "${v.code}"?`)) return;
    try {
      await axiosClient.delete(`/admin/vouchers/${v.id}`);
      toast.success(`Đã xóa mã ${v.code}`);
      setVouchers((prev) => prev.filter((x) => x.id !== v.id));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Quản lý khuyến mãi (Voucher)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tạo và điều phối mã giảm giá theo hạng thành viên, giá trị đơn tối thiểu và giới hạn lượt dùng.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          + Tạo mã giảm giá
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Mã Voucher</th>
                <th className="px-3 py-2.5">Mức giảm</th>
                <th className="px-3 py-2.5">Điều kiện</th>
                <th className="px-3 py-2.5">Lượt dùng</th>
                <th className="px-3 py-2.5">Hạn dùng</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={7} rows={4} />
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Chưa có mã giảm giá nào
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => {
                  const pct = Math.min(100, Math.round(((v.usedCount || 0) / Math.max(1, v.usageLimit || 1)) * 100));
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-semibold text-slate-900">{v.code}</p>
                        <p className="text-[11px] text-slate-500 max-w-[240px] truncate">{v.description}</p>
                      </td>
                      <td className="px-3 py-3 text-xs tabular-nums">
                        <p className="font-semibold text-slate-900">
                          {v.discountType === 'PERCENT'
                            ? `Giảm ${v.discountValue}%`
                            : `Giảm ${formatVND(v.discountValue)}`}
                        </p>
                        {v.maxDiscountAmount && (
                          <p className="text-[11px] text-slate-400">
                            Tối đa {formatVND(v.maxDiscountAmount)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <p className="text-slate-700 tabular-nums">
                          Đơn từ {formatVND(v.minOrderAmount)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {TIER_LABELS[v.minTier] || v.minTier}
                        </p>
                      </td>
                      <td className="px-3 py-3 w-36">
                        <div className="flex justify-between text-[11px] tabular-nums mb-1">
                          <span className="font-medium text-slate-700">
                            {v.usedCount}/{v.usageLimit}
                          </span>
                          <span className="text-slate-400">{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-slate-800 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(v.expiresAt)}
                        {v.expired && (
                          <span className="block text-[10px] font-semibold text-red-600">Đã hết hạn</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggle(v)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border ${
                            v.active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {v.active ? (
                            <>
                              <Eye className="w-3 h-3" /> Đang bật
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Tạm khóa
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(v)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingId ? 'Chỉnh sửa Voucher' : 'Tạo mã giảm giá mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Mã Voucher *</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="VD: TET2027"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono uppercase focus:border-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Hạng thành viên *</label>
                  <select
                    value={form.minTier}
                    onChange={(e) => setForm({ ...form, minTier: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-slate-900 outline-none"
                  >
                    <option value="MEMBER">Mọi thành viên (từ 0₫)</option>
                    <option value="SILVER">Hạng Bạc trở lên (≥ 5 triệu)</option>
                    <option value="GOLD">Vàng trở lên (≥ 15 triệu)</option>
                    <option value="DIAMOND">Chỉ Kim Cương (≥ 50 triệu)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Mô tả chương trình *</label>
                <input
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="VD: Giảm 10% tối đa 1 triệu cho đơn từ 10 triệu"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Loại giảm *</label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-slate-900 outline-none"
                  >
                    <option value="FIXED">Số tiền cố định (VNĐ)</option>
                    <option value="PERCENT">Phần trăm (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {form.discountType === 'PERCENT' ? 'Phần trăm giảm (1-90%) *' : 'Số tiền giảm (VNĐ) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={form.discountType === 'PERCENT' ? 90 : undefined}
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums focus:border-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Đơn tối thiểu (VNĐ) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums focus:border-slate-900 outline-none"
                  />
                </div>
                {form.discountType === 'PERCENT' ? (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Giảm tối đa (VNĐ)</label>
                    <input
                      type="number"
                      min={0}
                      value={form.maxDiscountAmount}
                      onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                      placeholder="VD: 1500000"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums focus:border-slate-900 outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Giới hạn lượt dùng *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={form.usageLimit}
                      onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums focus:border-slate-900 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {form.discountType === 'PERCENT' && (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Giới hạn lượt dùng *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={form.usageLimit}
                      onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums focus:border-slate-900 outline-none"
                    />
                  </div>
                )}
                <div className={form.discountType === 'PERCENT' ? '' : 'col-span-2'}>
                  <label className="block font-medium text-slate-700 mb-1">Ngày hết hạn *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Kích hoạt mã giảm giá ngay
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingId ? 'Lưu thay đổi' : 'Tạo Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
