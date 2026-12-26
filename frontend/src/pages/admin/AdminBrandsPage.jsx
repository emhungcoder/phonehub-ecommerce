import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Pencil,
  Trash2,
  X,
  Loader2,
  Smartphone,
  PlugZap,
  Upload,
  Eye,
  EyeOff,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import ProductImage from '../../components/ProductImage';
import { getApiErrorMessage } from '../../utils/format';

const TYPE_META = {
  PHONE: {
    label: 'Điện thoại',
    cls: 'bg-slate-100 text-slate-800 border-slate-200',
  },
  ACCESSORY: {
    label: 'Phụ kiện',
    cls: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  BOTH: {
    label: 'Điện thoại & Phụ kiện',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

const EMPTY_FORM = {
  name: '',
  type: 'PHONE',
  tagline: '',
  logoUrl: '',
  sortOrder: 10,
  active: true,
};

export default function AdminBrandsPage() {
  const toast = useToast();
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('ALL'); // ALL | PHONE | ACCESSORY | EXACT_BOTH
  const [keyword, setKeyword] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const fileInputRef = useRef(null);

  const fetchBrands = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/brands', {
        params: {
          type: typeFilter === 'ALL' ? undefined : typeFilter,
          keyword: keyword.trim() || undefined,
        },
      });
      setBrands(res.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrands();
  }, [typeFilter]);

  const openCreateModal = (defaultType = 'PHONE') => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      type: defaultType,
      sortOrder: brands.length + 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (brand) => {
    setEditingId(brand.id);
    setForm({
      name: brand.name || '',
      type: brand.type || 'PHONE',
      tagline: brand.tagline || '',
      logoUrl: brand.logoUrl || '',
      sortOrder: brand.sortOrder ?? 0,
      active: brand.active !== false,
    });
    setModalOpen(true);
  };

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('files', file);
      const res = await axiosClient.post('/upload?folder=brands', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploaded = res.data?.[0];
      if (uploaded?.url) {
        setForm((prev) => ({ ...prev, logoUrl: uploaded.url }));
        toast.success('Đã tải ảnh logo thương hiệu');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải logo'));
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        tagline: form.tagline.trim(),
        logoUrl: form.logoUrl.trim() || null,
        sortOrder: Number(form.sortOrder || 0),
        active: Boolean(form.active),
      };

      if (editingId) {
        await axiosClient.put(`/admin/brands/${editingId}`, payload);
        toast.success('Đã cập nhật thương hiệu');
      } else {
        await axiosClient.post('/admin/brands', payload);
        toast.success('Đã thêm thương hiệu mới');
      }
      setModalOpen(false);
      fetchBrands();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu thương hiệu'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (brand) => {
    try {
      const res = await axiosClient.patch(`/admin/brands/${brand.id}/toggle-active`);
      setBrands((prev) => prev.map((b) => (b.id === brand.id ? res.data : b)));
      toast.success(
        res.data.active
          ? `Đã hiện thương hiệu "${brand.name}"`
          : `Đã ẩn thương hiệu "${brand.name}"`
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (brand) => {
    if (!window.confirm(`Xác nhận xóa thương hiệu "${brand.name}"?`)) return;
    try {
      await axiosClient.delete(`/admin/brands/${brand.id}`);
      toast.success(`Đã xóa thương hiệu "${brand.name}"`);
      setBrands((prev) => prev.filter((b) => b.id !== brand.id));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Quản lý thương hiệu (Hãng)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Thêm, sửa, ẩn hoặc xóa hãng Điện thoại và hãng Phụ kiện. Tự động đồng bộ với bộ lọc cửa hàng và form thêm sản phẩm.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal('ACCESSORY')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors"
          >
            <PlugZap className="w-3.5 h-3.5 text-slate-500" />
            + Hãng phụ kiện
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('PHONE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5" />
            + Hãng điện thoại
          </button>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'PHONE', label: 'Hãng Điện thoại' },
              { id: 'ACCESSORY', label: 'Hãng Phụ kiện' },
              { id: 'EXACT_BOTH', label: 'Cả hai' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  typeFilter === t.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchBrands();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm tên thương hiệu..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none w-56"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              Tìm
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 w-14">Thứ tự</th>
                <th className="px-3 py-2.5">Thương hiệu</th>
                <th className="px-3 py-2.5">Phân loại</th>
                <th className="px-3 py-2.5">Mô tả ngắn</th>
                <th className="px-3 py-2.5 text-right">Sản phẩm</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={7} rows={6} />
              ) : brands.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Chưa có thương hiệu nào phù hợp
                  </td>
                </tr>
              ) : (
                brands.map((b) => {
                  const meta = TYPE_META[b.type] || TYPE_META.PHONE;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-400 font-mono tabular-nums">
                        #{b.sortOrder}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200/80 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                            {b.logoUrl ? (
                              <ProductImage
                                src={b.logoUrl}
                                alt={b.name}
                                className="w-full h-full object-contain"
                                iconClassName="w-4 h-4 text-slate-300"
                              />
                            ) : (
                              <span className="text-xs font-bold text-slate-700">
                                {b.name?.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{b.name}</p>
                            <p className="text-[11px] text-slate-400 font-mono">{b.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 max-w-[260px] truncate">
                        {b.tagline || '—'}
                      </td>
                      <td className="px-3 py-3 text-right text-xs tabular-nums">
                        <span className="font-semibold text-slate-900">{b.totalProductCount}</span>
                        <span className="text-[11px] text-slate-400 ml-1">
                          ({b.phoneCount} ĐT · {b.accessoryCount} PK)
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(b)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                            b.active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                          title="Nhấn để chuyển trạng thái hiển thị"
                        >
                          {b.active ? (
                            <>
                              <Eye className="w-3 h-3" /> Đang hiện
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Đang ẩn
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(b)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            title="Chỉnh sửa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(b)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Xóa"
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingId ? 'Chỉnh sửa thương hiệu' : 'Thêm thương hiệu mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Tên thương hiệu *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Nothing, Google Pixel, Momax, ESR..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                />
                {editingId && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Đổi tên hãng sẽ tự động cập nhật đồng bộ tên hãng trên toàn bộ sản phẩm liên quan.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Phân loại hãng *
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-slate-900 outline-none"
                  >
                    <option value="PHONE">Chỉ Điện thoại</option>
                    <option value="ACCESSORY">Chỉ Phụ kiện</option>
                    <option value="BOTH">Cả Điện thoại &amp; Phụ kiện</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Thứ tự hiển thị
                  </label>
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Mô tả ngắn (Tagline)
                </label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="VD: Thiết kế trong suốt độc bản & Android mượt mà"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                />
              </div>

              {/* Optional Logo Upload */}
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Logo thương hiệu (tùy chọn)
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    {form.logoUrl ? (
                      <ProductImage
                        src={form.logoUrl}
                        alt={form.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs font-bold text-slate-400">LOGO</span>
                    )}
                  </div>
                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={handleUploadLogo}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold"
                    >
                      {uploadingLogo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Tải ảnh từ máy
                    </button>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, logoUrl: '' }))}
                        className="text-red-600 hover:underline font-medium"
                      >
                        Xóa logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Hiển thị thương hiệu trên cửa hàng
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
                  {editingId ? 'Lưu thay đổi' : 'Tạo thương hiệu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
