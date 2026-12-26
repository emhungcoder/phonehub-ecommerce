import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Loader2,
  Zap,
  Star,
  PlusCircle,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import ProductImage from '../../components/ProductImage';
import ImageUploader from '../../components/ImageUploader';
import { CATEGORY_MAP, formatVND, getApiErrorMessage } from '../../utils/format';

const ADMIN_BRANDS = [
  'Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Realme', 'Vivo', 'OnePlus',
  'Anker', 'Baseus', 'Ugreen', 'Spigen', 'Belkin',
];

const ADMIN_CATEGORIES = [
  { key: 'PHONE', label: 'Điện thoại' },
  { key: 'CASE', label: 'Ốp lưng' },
  { key: 'CHARGER', label: 'Cục sạc' },
  { key: 'CABLE', label: 'Dây sạc' },
  { key: 'POWER_BANK', label: 'Pin dự phòng' },
  { key: 'SCREEN_PROTECTOR', label: 'Kính cường lực' },
  { key: 'AUDIO', label: 'Tai nghe' },
];

const EMPTY_FORM = {
  name: '',
  brand: 'Apple',
  category: 'PHONE',
  price: '',
  originalPrice: '',
  stock: 20,
  images: [],
  description: '',
  ram: '8GB',
  storage: '256GB',
  screen: '6.7 inch OLED 120Hz',
  chipset: '',
  rearCamera: '',
  frontCamera: '',
  battery: '',
  os: '',
  connectivity: '5G, Wi-Fi 7, Bluetooth 5.3, NFC',
  featured: true,
  flashSale: false,
  active: true,
  variants: [
    { color: 'Đen Titan', colorHex: '#1E293B', storage: '256GB', price: '', originalPrice: '', stock: 10 },
  ],
};

export default function AdminProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/products', {
        params: {
          keyword: keyword || undefined,
          brand: brandFilter || undefined,
          category: categoryFilter || undefined,
          size: 50,
        },
      });
      setProducts(res.data.content || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [brandFilter, categoryFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingId(product.id);
    const galleryImages =
      product.gallery?.length > 0
        ? product.gallery.map((g) => ({
            url: g.url,
            color: g.color || '',
            thumbnail: Boolean(g.thumbnail),
          }))
        : (product.images || []).map((url, idx) => ({
            url,
            color: '',
            thumbnail: url === product.thumbnail || idx === 0,
          }));

    setForm({
      name: product.name || '',
      brand: product.brand || 'Apple',
      category: product.category || 'PHONE',
      price: product.price ?? '',
      originalPrice: product.originalPrice ?? '',
      stock: product.stock ?? 0,
      images: galleryImages,
      description: product.description || '',
      ram: product.ram || '',
      storage: product.storage || '',
      screen: product.screen || '',
      chipset: product.chipset || '',
      rearCamera: product.rearCamera || '',
      frontCamera: product.frontCamera || '',
      battery: product.battery || '',
      os: product.os || '',
      connectivity: product.connectivity || '',
      featured: Boolean(product.featured),
      flashSale: Boolean(product.flashSale),
      active: product.active !== false,
      variants:
        product.variants?.length > 0
          ? product.variants.map((v) => ({
              color: v.color,
              colorHex: v.colorHex || '#1E293B',
              storage: v.storage,
              price: v.price,
              originalPrice: v.originalPrice,
              stock: v.stock,
            }))
          : [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.images || form.images.length === 0) {
      toast.error('Vui lòng tải lên ít nhất 1 ảnh sản phẩm');
      return;
    }

    setSaving(true);
    try {
      const basePrice = Number(form.price);
      const baseOriginal = Number(form.originalPrice || form.price);
      const hasThumb = form.images.some((img) => img.thumbnail);

      const payload = {
        name: form.name,
        brand: form.brand,
        category: form.category || 'PHONE',
        price: basePrice,
        originalPrice: baseOriginal,
        stock: Number(form.stock),
        images: form.images.map((img, idx) => ({
          url: img.url,
          color: img.color || null,
          thumbnail: hasThumb ? Boolean(img.thumbnail) : idx === 0,
        })),
        description: form.description,
        ram: form.ram,
        storage: form.storage,
        screen: form.screen,
        chipset: form.chipset,
        rearCamera: form.rearCamera,
        frontCamera: form.frontCamera,
        battery: form.battery,
        os: form.os,
        connectivity: form.connectivity,
        featured: form.featured,
        flashSale: form.flashSale,
        active: form.active,
        variants: form.variants
          .filter((v) => v.color.trim() && v.storage.trim())
          .map((v) => ({
            color: v.color.trim(),
            colorHex: v.colorHex || '#1E293B',
            storage: v.storage.trim(),
            price: Number(v.price || basePrice),
            originalPrice: Number(v.originalPrice || baseOriginal),
            stock: Number(v.stock || 5),
          })),
      };

      if (editingId) {
        await axiosClient.put(`/admin/products/${editingId}`, payload);
        toast.success('Cập nhật sản phẩm thành công');
      } else {
        await axiosClient.post('/admin/products', payload);
        toast.success('Thêm sản phẩm mới thành công');
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu sản phẩm'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${product.name}"?`)) return;
    try {
      await axiosClient.delete(`/admin/products/${product.id}`);
      toast.success('Đã xóa sản phẩm');
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const addVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          color: '',
          colorHex: '#2563EB',
          storage: '256GB',
          price: prev.price || '',
          originalPrice: prev.originalPrice || '',
          stock: 10,
        },
      ],
    }));
  };

  const updateVariant = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === idx ? { ...v, [field]: value } : v)),
    }));
  };

  const removeVariant = (idx) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Quản lý sản phẩm</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Thêm mới, chỉnh sửa cấu hình, giá bán và tồn kho điện thoại
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-md shadow-blue-500/20"
        >
          <Plus className="w-4 h-4" />
          Thêm điện thoại
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchProducts();
          }}
          className="relative flex-1"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên điện thoại, hãng, chip..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
          />
        </form>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
        >
          <option value="">Tất cả danh mục</option>
          <option value="PHONE">Điện thoại</option>
          <option value="ACCESSORY">Tất cả Phụ kiện</option>
          {ADMIN_CATEGORIES.filter((c) => c.key !== 'PHONE').map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
        >
          <option value="">Tất cả thương hiệu</option>
          {ADMIN_BRANDS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={fetchProducts}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800"
        >
          Tìm kiếm
        </button>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Sản phẩm</th>
                <th className="px-5 py-3.5">Hãng</th>
                <th className="px-5 py-3.5">Giá bán</th>
                <th className="px-5 py-3.5">Tồn kho</th>
                <th className="px-5 py-3.5">Nhãn</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={6} rows={6} />
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    Không có sản phẩm nào
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 p-1 shrink-0 overflow-hidden">
                          <ProductImage src={p.thumbnail} alt={p.name} iconClassName="w-5 h-5 text-slate-300" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{p.name}</p>
                          <p className="text-xs text-slate-400">
                            {CATEGORY_MAP[p.category]?.shortLabel || 'Điện thoại'}
                            {p.ram ? ` • ${p.ram}/${p.storage}` : ''} • {p.variants?.length || 0} phiên bản
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-700">{p.brand}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-extrabold text-[#EF4444]">{formatVND(p.price)}</p>
                      {p.originalPrice > p.price && (
                        <p className="text-xs text-slate-400 line-through">
                          {formatVND(p.originalPrice)}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          p.stock > 10
                            ? 'bg-emerald-50 text-emerald-700'
                            : p.stock > 0
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {p.stock} máy
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {p.flashSale && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-[#EF4444] text-[11px] font-bold">
                            <Zap className="w-3 h-3 fill-current" /> Sale
                          </span>
                        )}
                        {p.featured && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] text-[11px] font-bold">
                            <Star className="w-3 h-3 fill-current" /> Nổi bật
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#2563EB] hover:bg-blue-50 transition-colors"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingId ? 'Chỉnh sửa điện thoại' : 'Thêm điện thoại mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-5">
              {/* Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tên điện thoại *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="VD: iPhone 16 Pro Max"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Thương hiệu *
                  </label>
                  <select
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  >
                    {ADMIN_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Danh mục sản phẩm *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  >
                    {ADMIN_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Giá bán (VNĐ) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="32990000"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Giá gốc (VNĐ) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={form.originalPrice}
                    onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                    placeholder="34990000"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tổng tồn kho *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>
              </div>

              {/* Drag & Drop Dynamic Image Uploader */}
              <ImageUploader
                images={form.images}
                onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                availableColors={form.variants.map((v) => v.color)}
                folder="products"
                disabled={saving}
              />

              {/* Technical Specs */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
                  Cấu hình kỹ thuật
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    placeholder="RAM (VD: 8GB)"
                    value={form.ram}
                    onChange={(e) => setForm({ ...form, ram: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="ROM mặc định (VD: 256GB)"
                    value={form.storage}
                    onChange={(e) => setForm({ ...form, storage: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Hệ điều hành (VD: iOS 18)"
                    value={form.os}
                    onChange={(e) => setForm({ ...form, os: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Màn hình"
                    value={form.screen}
                    onChange={(e) => setForm({ ...form, screen: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Chip xử lý"
                    value={form.chipset}
                    onChange={(e) => setForm({ ...form, chipset: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Camera sau"
                    value={form.rearCamera}
                    onChange={(e) => setForm({ ...form, rearCamera: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Camera trước"
                    value={form.frontCamera}
                    onChange={(e) => setForm({ ...form, frontCamera: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Pin & Sạc"
                    value={form.battery}
                    onChange={(e) => setForm({ ...form, battery: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <input
                    placeholder="Kết nối"
                    value={form.connectivity}
                    onChange={(e) => setForm({ ...form, connectivity: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mô tả sản phẩm
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                />
              </div>

              {/* Variants */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Phiên bản Màu sắc & Dung lượng
                  </h3>
                  <button
                    type="button"
                    onClick={addVariantRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Thêm phiên bản
                  </button>
                </div>

                {form.variants.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200/70"
                  >
                    <input
                      placeholder="Tên màu"
                      value={v.color}
                      onChange={(e) => updateVariant(idx, 'color', e.target.value)}
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="color"
                      value={v.colorHex}
                      onChange={(e) => updateVariant(idx, 'colorHex', e.target.value)}
                      className="col-span-1 h-8 w-full rounded cursor-pointer border border-slate-200"
                    />
                    <input
                      placeholder="ROM"
                      value={v.storage}
                      onChange={(e) => updateVariant(idx, 'storage', e.target.value)}
                      className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Giá bán"
                      value={v.price}
                      onChange={(e) => updateVariant(idx, 'price', e.target.value)}
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Kho"
                      value={v.stock}
                      onChange={(e) => updateVariant(idx, 'stock', e.target.value)}
                      className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 pt-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="accent-[#2563EB] w-4 h-4"
                  />
                  Sản phẩm nổi bật
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.flashSale}
                    onChange={(e) => setForm({ ...form, flashSale: e.target.checked })}
                    className="accent-[#EF4444] w-4 h-4"
                  />
                  Hiển thị Flash Sale
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="accent-emerald-600 w-4 h-4"
                  />
                  Đang kinh doanh
                </label>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-sm disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Lưu cập nhật' : 'Tạo sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
