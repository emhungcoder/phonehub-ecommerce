import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Loader2,
  Smartphone,
  PlugZap,
  PlusCircle,
  CheckSquare,
  Square,
  Zap,
  Star,
  EyeOff,
  Eye,
  Percent,
  PackagePlus,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import ProductImage from '../../components/ProductImage';
import ImageUploader from '../../components/ImageUploader';
import { CATEGORY_MAP, formatVND, getApiErrorMessage } from '../../utils/format';

const DEFAULT_PHONE_BRANDS = ['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Realme', 'Vivo', 'OnePlus'];
const DEFAULT_ACCESSORY_BRANDS = ['Anker', 'Baseus', 'Ugreen', 'Spigen', 'Belkin', 'Apple', 'Samsung', 'Xiaomi'];

const ACCESSORY_CATEGORIES = [
  { key: 'CASE', label: 'Ốp lưng' },
  { key: 'CHARGER', label: 'Cục sạc' },
  { key: 'CABLE', label: 'Dây sạc' },
  { key: 'POWER_BANK', label: 'Pin dự phòng' },
  { key: 'SCREEN_PROTECTOR', label: 'Kính cường lực' },
  { key: 'AUDIO', label: 'Tai nghe' },
];

const createPhoneForm = () => ({
  productType: 'PHONE',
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
  os: 'iOS 18',
  connectivity: '5G, Wi-Fi 7, Bluetooth 5.3, NFC',
  featured: true,
  flashSale: false,
  active: true,
  variants: [
    { color: 'Đen Titan', colorHex: '#1E293B', storage: '256GB', price: '', originalPrice: '', stock: 10 },
  ],
});

const createAccessoryForm = () => ({
  productType: 'ACCESSORY',
  name: '',
  brand: 'Anker',
  category: 'CHARGER',
  price: '',
  originalPrice: '',
  stock: 40,
  images: [],
  description: '',
  ram: '',
  storage: '',
  screen: '', // Thông số nổi bật (VD: 65W GaN • 3 cổng)
  chipset: '', // Chất liệu / Tương thích
  rearCamera: '',
  frontCamera: '',
  battery: 'Bảo hành chính hãng 12 tháng 1 đổi 1',
  os: '',
  connectivity: '', // Chuẩn kết nối (VD: USB-C PD 3.0 / MagSafe)
  featured: false,
  flashSale: false,
  active: true,
  variants: [
    { color: 'Đen', colorHex: '#18181B', storage: 'Tiêu chuẩn', price: '', originalPrice: '', stock: 40 },
  ],
});

export default function AdminProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [phoneBrands, setPhoneBrands] = useState(DEFAULT_PHONE_BRANDS);
  const [accessoryBrands, setAccessoryBrands] = useState(DEFAULT_ACCESSORY_BRANDS);

  const [typeTab, setTypeTab] = useState('ALL'); // ALL | PHONE | ACCESSORY
  const [subCategory, setSubCategory] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [keyword, setKeyword] = useState('');

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDiscount, setBulkDiscount] = useState('10');
  const [bulkStockDelta, setBulkStockDelta] = useState('10');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createPhoneForm());
  const [saving, setSaving] = useState(false);

  const effectiveCategory = useMemo(() => {
    if (typeTab === 'PHONE') return 'PHONE';
    if (typeTab === 'ACCESSORY') return subCategory || 'ACCESSORY';
    return undefined;
  }, [typeTab, subCategory]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/products', {
        params: {
          keyword: keyword.trim() || undefined,
          brand: brandFilter || undefined,
          category: effectiveCategory,
          size: 80,
        },
      });
      setProducts(res.data.content || []);
      setSelectedIds([]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    axiosClient
      .get('/brands')
      .then((res) => {
        const list = res.data || [];
        if (list.length === 0) return;
        const pList = list
          .filter((b) => b.type === 'PHONE' || b.type === 'BOTH')
          .map((b) => b.name);
        const aList = list
          .filter((b) => b.type === 'ACCESSORY' || b.type === 'BOTH')
          .map((b) => b.name);
        if (pList.length > 0) setPhoneBrands(pList);
        if (aList.length > 0) setAccessoryBrands(aList);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [typeTab, subCategory, brandFilter]);

  const allSelected = products.length > 0 && selectedIds.length === products.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const runBulkAction = async (action, value = null, confirmMessage = null) => {
    if (selectedIds.length === 0) return;
    if (confirmMessage && !window.confirm(confirmMessage)) return;

    setBulkBusy(true);
    try {
      const res = await axiosClient.post('/admin/products/bulk', {
        productIds: selectedIds,
        action,
        value,
      });
      toast.success(res.data?.message || 'Thao tác hàng loạt thành công');
      fetchProducts();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBulkBusy(false);
    }
  };

  const openCreateModal = (type) => {
    setEditingId(null);
    setForm(type === 'ACCESSORY' ? createAccessoryForm() : createPhoneForm());
    setModalOpen(true);
  };

  const switchModalProductType = (nextType) => {
    if (nextType === form.productType) return;
    const base = nextType === 'ACCESSORY' ? createAccessoryForm() : createPhoneForm();
    setForm({
      ...base,
      name: form.name,
      price: form.price,
      originalPrice: form.originalPrice,
      stock: form.stock,
      images: form.images,
      description: form.description,
    });
  };

  const openEditModal = (product) => {
    setEditingId(product.id);
    const isPhone = !product.category || product.category === 'PHONE';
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
      productType: isPhone ? 'PHONE' : 'ACCESSORY',
      name: product.name || '',
      brand: product.brand || (isPhone ? 'Apple' : 'Anker'),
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
      const isAccessory = form.productType === 'ACCESSORY';

      const payload = {
        name: form.name,
        brand: form.brand,
        category: isAccessory ? form.category || 'CHARGER' : 'PHONE',
        price: basePrice,
        originalPrice: baseOriginal,
        stock: Number(form.stock),
        images: form.images.map((img, idx) => ({
          url: img.url,
          color: img.color || null,
          thumbnail: hasThumb ? Boolean(img.thumbnail) : idx === 0,
        })),
        description: form.description,
        ram: isAccessory ? null : form.ram,
        storage: isAccessory ? null : form.storage,
        screen: form.screen,
        chipset: form.chipset,
        rearCamera: isAccessory ? null : form.rearCamera,
        frontCamera: isAccessory ? null : form.frontCamera,
        battery: form.battery,
        os: isAccessory ? null : form.os,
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
        toast.success('Đã cập nhật sản phẩm');
      } else {
        await axiosClient.post('/admin/products', payload);
        toast.success(isAccessory ? 'Đã thêm phụ kiện mới' : 'Đã thêm điện thoại mới');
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
    if (!window.confirm(`Xác nhận xóa "${product.name}" khỏi hệ thống?`)) return;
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
          colorHex: '#1E293B',
          storage: prev.productType === 'ACCESSORY' ? 'Tiêu chuẩn' : '256GB',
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

  const availableFilterBrands =
    typeTab === 'PHONE'
      ? phoneBrands
      : typeTab === 'ACCESSORY'
      ? accessoryBrands
      : Array.from(new Set([...phoneBrands, ...accessoryBrands]));

  const modalBrands = useMemo(() => {
    const base = form.productType === 'ACCESSORY' ? accessoryBrands : phoneBrands;
    return form.brand && !base.includes(form.brand) ? [form.brand, ...base] : base;
  }, [form.productType, form.brand, phoneBrands, accessoryBrands]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Danh mục sản phẩm
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý riêng biệt Điện thoại &amp; Phụ kiện, hỗ trợ thao tác hàng loạt và tải ảnh động.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal('ACCESSORY')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors"
          >
            <PlugZap className="w-3.5 h-3.5 text-slate-500" />
            + Thêm phụ kiện
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('PHONE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5" />
            + Thêm điện thoại
          </button>
        </div>
      </div>

      {/* Main Card with Tabs + Filters + Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Top Type Tabs + Search */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {[
                { id: 'ALL', label: 'Tất cả' },
                { id: 'PHONE', label: 'Điện thoại' },
                { id: 'ACCESSORY', label: 'Phụ kiện' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTypeTab(t.id);
                    setSubCategory('');
                    setBrandFilter('');
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    typeTab === t.id
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {typeTab === 'ACCESSORY' && (
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white outline-none focus:border-slate-900"
              >
                <option value="">Tất cả loại phụ kiện</option>
                {ACCESSORY_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchProducts();
              }}
              className="relative flex-1 sm:w-64"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm tên sản phẩm, hãng..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none"
              />
            </form>

            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white outline-none focus:border-slate-900"
            >
              <option value="">Tất cả hãng</option>
              {availableFilterBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={fetchProducts}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
            >
              Lọc
            </button>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="font-semibold tabular-nums">
                Đã chọn {selectedIds.length} sản phẩm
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
                onClick={() => runBulkAction('SET_FLASH_SALE')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium disabled:opacity-50"
              >
                <Zap className="w-3 h-3" /> Bật Sale
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => runBulkAction('UNSET_FLASH_SALE')}
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium disabled:opacity-50"
              >
                Tắt Sale
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => runBulkAction('SET_FEATURED')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium disabled:opacity-50"
              >
                <Star className="w-3 h-3" /> Nổi bật
              </button>

              {/* Inline discount apply */}
              <div className="inline-flex items-center bg-white/10 rounded overflow-hidden">
                <input
                  type="number"
                  min={1}
                  max={70}
                  value={bulkDiscount}
                  onChange={(e) => setBulkDiscount(e.target.value)}
                  className="w-11 px-1.5 py-1 bg-transparent text-white text-center outline-none tabular-nums"
                  title="% giảm giá trên giá gốc"
                />
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('APPLY_DISCOUNT_PERCENT', Number(bulkDiscount))}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-white/15 hover:bg-white/25 font-medium"
                >
                  <Percent className="w-3 h-3" /> Giảm giá
                </button>
              </div>

              {/* Inline stock add */}
              <div className="inline-flex items-center bg-white/10 rounded overflow-hidden">
                <input
                  type="number"
                  value={bulkStockDelta}
                  onChange={(e) => setBulkStockDelta(e.target.value)}
                  className="w-12 px-1.5 py-1 bg-transparent text-white text-center outline-none tabular-nums"
                  title="Cộng/trừ tồn kho"
                />
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('ADJUST_STOCK', Number(bulkStockDelta))}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-white/15 hover:bg-white/25 font-medium"
                >
                  <PackagePlus className="w-3 h-3" /> Cộng kho
                </button>
              </div>

              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => runBulkAction('ACTIVATE')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium"
                title="Mở bán lại"
              >
                <Eye className="w-3 h-3" /> Hiện
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => runBulkAction('DEACTIVATE')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-medium"
                title="Ẩn khỏi cửa hàng"
              >
                <EyeOff className="w-3 h-3" /> Ẩn
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() =>
                  runBulkAction(
                    'DELETE',
                    null,
                    `Xác nhận xóa vĩnh viễn ${selectedIds.length} sản phẩm đã chọn?`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                <Trash2 className="w-3 h-3" /> Xóa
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
                    onClick={toggleSelectAll}
                    className="text-slate-500 hover:text-slate-900"
                    aria-label="Chọn tất cả"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-4 h-4 text-slate-900" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="px-3 py-2.5">Sản phẩm</th>
                <th className="px-3 py-2.5">Phân loại</th>
                <th className="px-3 py-2.5">Hãng</th>
                <th className="px-3 py-2.5 text-right">Giá bán</th>
                <th className="px-3 py-2.5 text-right">Tồn kho</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={8} rows={6} />
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Không có sản phẩm phù hợp với bộ lọc hiện tại
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const checked = selectedIds.includes(p.id);
                  const isPhone = !p.category || p.category === 'PHONE';
                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        checked ? 'bg-slate-50' : ''
                      }`}
                    >
                      <td className="pl-4 pr-2 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSelectOne(p.id)}
                          className="text-slate-400 hover:text-slate-900"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-slate-900" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200/80 p-1 shrink-0 overflow-hidden">
                            <ProductImage
                              src={p.thumbnail}
                              alt={p.name}
                              iconClassName="w-4 h-4 text-slate-300"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-[260px]">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {isPhone && p.ram ? `${p.ram}/${p.storage} • ` : ''}
                              {p.variants?.length || 0} phiên bản • Đã bán {p.soldCount || 0}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                            isPhone
                              ? 'bg-slate-50 text-slate-700 border-slate-200'
                              : 'bg-blue-50/70 text-blue-700 border-blue-200/70'
                          }`}
                        >
                          {CATEGORY_MAP[p.category]?.shortLabel || 'Điện thoại'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700 font-medium">{p.brand}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <p className="font-semibold text-slate-900">{formatVND(p.price)}</p>
                        {p.originalPrice > p.price && (
                          <p className="text-[11px] text-slate-400 line-through">
                            {formatVND(p.originalPrice)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold ${
                            p.stock <= 0
                              ? 'bg-red-50 text-red-700'
                              : p.stock <= 10
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {!p.active && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-medium">
                              Đang ẩn
                            </span>
                          )}
                          {p.flashSale && (
                            <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 text-[11px] font-medium">
                              Flash Sale
                            </span>
                          )}
                          {p.featured && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                              Nổi bật
                            </span>
                          )}
                          {p.active && !p.flashSale && !p.featured && (
                            <span className="text-[11px] text-slate-400">Đang bán</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            title="Chỉnh sửa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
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

      {/* Create / Edit Modal with Phone vs Accessory Switch */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[92vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-semibold text-slate-900">
                  {editingId
                    ? form.productType === 'ACCESSORY'
                      ? 'Chỉnh sửa phụ kiện'
                      : 'Chỉnh sửa điện thoại'
                    : 'Thêm sản phẩm mới'}
                </h2>
                {!editingId && (
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => switchModalProductType('PHONE')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium ${
                        form.productType === 'PHONE'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" /> Điện thoại
                    </button>
                    <button
                      type="button"
                      onClick={() => switchModalProductType('ACCESSORY')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium ${
                        form.productType === 'ACCESSORY'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <PlugZap className="w-3.5 h-3.5" /> Phụ kiện
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-5 space-y-5 text-sm">
              {/* Basic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className={form.productType === 'ACCESSORY' ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {form.productType === 'ACCESSORY' ? 'Tên phụ kiện *' : 'Tên điện thoại *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={
                      form.productType === 'ACCESSORY'
                        ? 'VD: Củ sạc nhanh Anker 735 GaNPrime 65W'
                        : 'VD: iPhone 16 Pro Max'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-slate-900 outline-none"
                  />
                </div>

                {form.productType === 'ACCESSORY' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Loại phụ kiện *
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-slate-900 outline-none bg-white"
                    >
                      {ACCESSORY_CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Thương hiệu *
                  </label>
                  <select
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-slate-900 outline-none bg-white"
                  >
                    {modalBrands.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tổng tồn kho *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-slate-900 outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Giá bán (VNĐ) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder={form.productType === 'ACCESSORY' ? '990000' : '32990000'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-slate-900 outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Giá gốc (VNĐ) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={form.originalPrice}
                    onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                    placeholder={form.productType === 'ACCESSORY' ? '1290000' : '34990000'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-slate-900 outline-none tabular-nums"
                  />
                </div>
              </div>

              {/* Dynamic Drag & Drop Image Uploader */}
              <ImageUploader
                images={form.images}
                onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                availableColors={form.variants.map((v) => v.color)}
                folder="products"
                disabled={saving}
              />

              {/* Type-Specific Technical Specs */}
              {form.productType === 'PHONE' ? (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Cấu hình kỹ thuật điện thoại
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      placeholder="RAM (VD: 8GB)"
                      value={form.ram}
                      onChange={(e) => setForm({ ...form, ram: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="ROM mặc định (VD: 256GB)"
                      value={form.storage}
                      onChange={(e) => setForm({ ...form, storage: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Hệ điều hành (VD: iOS 18)"
                      value={form.os}
                      onChange={(e) => setForm({ ...form, os: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Màn hình"
                      value={form.screen}
                      onChange={(e) => setForm({ ...form, screen: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Chip xử lý"
                      value={form.chipset}
                      onChange={(e) => setForm({ ...form, chipset: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Camera sau"
                      value={form.rearCamera}
                      onChange={(e) => setForm({ ...form, rearCamera: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Camera trước"
                      value={form.frontCamera}
                      onChange={(e) => setForm({ ...form, frontCamera: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Pin & Sạc"
                      value={form.battery}
                      onChange={(e) => setForm({ ...form, battery: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Kết nối"
                      value={form.connectivity}
                      onChange={(e) => setForm({ ...form, connectivity: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Thông số phụ kiện
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      placeholder="Thông số nổi bật (VD: 65W GaN • 3 cổng / 20.000mAh)"
                      value={form.screen}
                      onChange={(e) => setForm({ ...form, screen: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Chuẩn kết nối / Tính năng (VD: PD 3.0, MagSafe, Qi2)"
                      value={form.connectivity}
                      onChange={(e) => setForm({ ...form, connectivity: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Chất liệu / Thiết bị tương thích (VD: iPhone 15/16, USB-C)"
                      value={form.chipset}
                      onChange={(e) => setForm({ ...form, chipset: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                    <input
                      placeholder="Chính sách bảo hành (VD: Bảo hành 12 tháng 1 đổi 1)"
                      value={form.battery}
                      onChange={(e) => setForm({ ...form, battery: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mô tả sản phẩm
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-slate-900"
                />
              </div>

              {/* Variants */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {form.productType === 'ACCESSORY'
                      ? 'Phiên bản màu sắc / tùy chọn'
                      : 'Phiên bản Màu sắc & Dung lượng'}
                  </h3>
                  <button
                    type="button"
                    onClick={addVariantRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Thêm phiên bản
                  </button>
                </div>

                {form.variants.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200/80 p-2 rounded-lg"
                  >
                    <input
                      placeholder="Màu sắc"
                      value={v.color}
                      onChange={(e) => updateVariant(idx, 'color', e.target.value)}
                      className="col-span-3 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-xs outline-none"
                    />
                    <input
                      type="color"
                      value={v.colorHex || '#1E293B'}
                      onChange={(e) => updateVariant(idx, 'colorHex', e.target.value)}
                      className="col-span-1 h-7 w-full rounded cursor-pointer border border-slate-200 bg-white p-0.5"
                    />
                    <input
                      placeholder={form.productType === 'ACCESSORY' ? 'Tùy chọn' : 'Dung lượng'}
                      value={v.storage}
                      onChange={(e) => updateVariant(idx, 'storage', e.target.value)}
                      className="col-span-2 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-xs outline-none"
                    />
                    <input
                      type="number"
                      placeholder="Giá bán"
                      value={v.price}
                      onChange={(e) => updateVariant(idx, 'price', e.target.value)}
                      className="col-span-3 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-xs outline-none tabular-nums"
                    />
                    <input
                      type="number"
                      placeholder="Kho"
                      value={v.stock}
                      onChange={(e) => updateVariant(idx, 'stock', e.target.value)}
                      className="col-span-2 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-xs outline-none tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 pt-2 border-t border-slate-100 text-xs font-medium text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Hiển thị Nổi bật
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.flashSale}
                    onChange={(e) => setForm({ ...form, flashSale: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Gắn nhãn Flash Sale
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Đang kinh doanh
                </label>
              </div>

              {/* Footer */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingId ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
