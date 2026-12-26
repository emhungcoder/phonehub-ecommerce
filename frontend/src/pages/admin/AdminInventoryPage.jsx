import { Fragment, useEffect, useState } from 'react';
import {
  Search,
  Save,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
  Boxes,
  Store,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import ProductImage from '../../components/ProductImage';
import { TableRowSkeleton } from '../../components/Skeletons';
import { CATEGORY_MAP, formatVND, getApiErrorMessage } from '../../utils/format';

export default function AdminInventoryPage() {
  const toast = useToast();

  const [viewMode, setViewMode] = useState('CATALOG'); // CATALOG | BRANCHES
  const [summary, setSummary] = useState({ totalSkus: 0, outOfStockCount: 0, lowStockCount: 0, totalUnits: 0 });
  const [items, setItems] = useState([]);
  const [branchStocks, setBranchStocks] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('');
  const [keyword, setKeyword] = useState('');

  // Local inline edits
  const [stockDrafts, setStockDrafts] = useState({});
  const [variantDrafts, setVariantDrafts] = useState({});
  const [branchDrafts, setBranchDrafts] = useState({});
  const [expandedIds, setExpandedIds] = useState({});
  const [savingId, setSavingId] = useState(null);

  // Bulk stock adjust
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkMode, setBulkMode] = useState('ADD');
  const [bulkAmount, setBulkAmount] = useState('10');
  const [bulkNote, setBulkNote] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  const fetchCatalogInventory = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/inventory', {
        params: {
          type: typeFilter === 'ALL' ? undefined : typeFilter,
          stockStatus: stockFilter === 'ALL' ? undefined : stockFilter,
          keyword: keyword.trim() || undefined,
        },
      });
      setSummary(res.data.summary || {});
      const list = res.data.items || [];
      setItems(list);
      const nextDrafts = {};
      const nextVarDrafts = {};
      list.forEach((it) => {
        nextDrafts[it.id] = it.stock;
        (it.variants || []).forEach((v) => {
          nextVarDrafts[v.id] = v.stock;
        });
      });
      setStockDrafts(nextDrafts);
      setVariantDrafts(nextVarDrafts);
      setSelectedIds([]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchBranchInventory = async () => {
    setLoading(true);
    try {
      const [bRes, sRes] = await Promise.all([
        branches.length ? Promise.resolve({ data: branches }) : axiosClient.get('/branches'),
        axiosClient.get('/admin/inventory/branches', {
          params: {
            branchId: branchFilter || undefined,
            keyword: keyword.trim() || undefined,
          },
        }),
      ]);
      if (!branches.length) setBranches(bRes.data || []);
      const list = sRes.data || [];
      setBranchStocks(list);
      const drafts = {};
      list.forEach((bs) => {
        drafts[bs.id] = bs.quantity;
      });
      setBranchDrafts(drafts);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'CATALOG') {
      fetchCatalogInventory();
    } else {
      fetchBranchInventory();
    }
  }, [viewMode, typeFilter, stockFilter, branchFilter]);

  const handleSaveProductStock = async (item, useVariants = false) => {
    setSavingId(item.id);
    try {
      const payload = useVariants
        ? {
            variants: (item.variants || []).map((v) => ({
              variantId: v.id,
              stock: Math.max(0, Number(variantDrafts[v.id] ?? v.stock)),
            })),
          }
        : {
            stock: Math.max(0, Number(stockDrafts[item.id] ?? item.stock)),
          };

      const res = await axiosClient.patch(`/admin/inventory/products/${item.id}`, payload);
      const updated = res.data;
      setItems((prev) => prev.map((p) => (p.id === item.id ? updated : p)));
      setStockDrafts((prev) => ({ ...prev, [item.id]: updated.stock }));
      toast.success(`Đã cập nhật tồn kho "${item.name}" (${updated.stock})`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveBranchStock = async (bs) => {
    setSavingId(`b-${bs.id}`);
    try {
      const qty = Math.max(0, Number(branchDrafts[bs.id] ?? bs.quantity));
      const res = await axiosClient.patch(`/admin/inventory/branches/${bs.id}`, { quantity: qty });
      setBranchStocks((prev) => prev.map((x) => (x.id === bs.id ? res.data : x)));
      toast.success(`Đã cập nhật kho ${bs.branchName}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkAdjust = async () => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const res = await axiosClient.post('/admin/inventory/bulk-adjust', {
        productIds: selectedIds,
        mode: bulkMode,
        amount: Number(bulkAmount),
        note: bulkNote.trim() || undefined,
      });
      toast.success(res.data?.message || 'Cập nhật tồn kho hàng loạt thành công');
      setBulkNote('');
      fetchCatalogInventory();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBulkSaving(false);
    }
  };

  const allSelected = items.length > 0 && selectedIds.length === items.length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Quản lý tồn kho</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi cảnh báo hết hàng, điều chỉnh kho từng biến thể và tồn kho 4 chi nhánh. Mọi thay đổi đều lưu nhật ký.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('CATALOG')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
              viewMode === 'CATALOG' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" /> Kho tổng &amp; Biến thể
          </button>
          <button
            type="button"
            onClick={() => setViewMode('BRANCHES')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
              viewMode === 'BRANCHES' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Store className="w-3.5 h-3.5" /> Kho theo chi nhánh
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Tổng mã sản phẩm (SKU)</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">{summary.totalSkus || 0}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Tổng số lượng tồn</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {(summary.totalUnits || 0).toLocaleString('vi-VN')}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-amber-700 font-medium flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Sắp hết hàng (&le; 10)
          </p>
          <p className="text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
            {summary.lowStockCount || 0}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-red-600 font-medium">Hết hàng (0)</p>
          <p className="text-2xl font-semibold text-red-600 mt-1 tabular-nums">
            {summary.outOfStockCount || 0}
          </p>
        </div>
      </div>

      {/* Main Inventory Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Filters */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          {viewMode === 'CATALOG' ? (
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
                    onClick={() => setTypeFilter(t.id)}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      typeFilter === t.id
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white outline-none focus:border-slate-900"
              >
                <option value="ALL">Mọi trạng thái kho</option>
                <option value="OUT">Hết hàng (0)</option>
                <option value="LOW">Sắp hết (1 - 10)</option>
                <option value="OK">Còn nhiều (&gt; 10)</option>
              </select>
            </div>
          ) : (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white outline-none focus:border-slate-900"
            >
              <option value="">Tất cả chi nhánh</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.city})
                </option>
              ))}
            </select>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              viewMode === 'CATALOG' ? fetchCatalogInventory() : fetchBranchInventory();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm sản phẩm, hãng..."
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

        {/* Bulk Stock Adjust Bar */}
        {viewMode === 'CATALOG' && selectedIds.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold tabular-nums">
              Điều chỉnh nhanh cho {selectedIds.length} sản phẩm
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkMode}
                onChange={(e) => setBulkMode(e.target.value)}
                className="px-2.5 py-1 rounded bg-white/10 text-white border border-white/15 outline-none"
              >
                <option value="ADD" className="text-slate-900">Cộng / Trừ (+/-)</option>
                <option value="SET" className="text-slate-900">Đặt tồn kho bằng (=)</option>
              </select>
              <input
                type="number"
                value={bulkAmount}
                onChange={(e) => setBulkAmount(e.target.value)}
                className="w-20 px-2.5 py-1 rounded bg-white/10 text-white border border-white/15 outline-none tabular-nums"
              />
              <input
                type="text"
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                placeholder="Ghi chú nhập/kiểm kho..."
                className="w-44 px-2.5 py-1 rounded bg-white/10 text-white placeholder:text-slate-400 border border-white/15 outline-none"
              />
              <button
                type="button"
                disabled={bulkSaving}
                onClick={handleBulkAdjust}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-white text-slate-900 hover:bg-slate-100 font-semibold disabled:opacity-50"
              >
                {bulkSaving && <Loader2 className="w-3 h-3 animate-spin" />}
                Áp dụng
              </button>
            </div>
          </div>
        )}

        {/* Table Content */}
        {viewMode === 'CATALOG' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="pl-4 pr-2 py-2.5 w-10">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds(allSelected ? [] : items.map((i) => i.id))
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
                  <th className="px-3 py-2.5">Sản phẩm</th>
                  <th className="px-3 py-2.5">Loại</th>
                  <th className="px-3 py-2.5 text-right">Đã bán</th>
                  <th className="px-3 py-2.5 text-right">Tồn kho hiện tại</th>
                  <th className="px-4 py-2.5 text-right">Cập nhật nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableRowSkeleton cols={6} rows={6} />
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">
                      Không có dữ liệu tồn kho phù hợp
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const isExpanded = Boolean(expandedIds[item.id]);
                    const hasVariants = (item.variants || []).length > 0;
                    const draft = stockDrafts[item.id] ?? item.stock;
                    const dirty = Number(draft) !== Number(item.stock);
                    const checked = selectedIds.includes(item.id);
                    return (
                      <Fragment key={item.id}>
                        <tr className="hover:bg-slate-50/70">
                          <td className="pl-4 pr-2 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(item.id)
                                    ? prev.filter((x) => x !== item.id)
                                    : [...prev, item.id]
                                )
                              }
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
                            <div className="flex items-center gap-2.5">
                              {hasVariants ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedIds((prev) => ({
                                      ...prev,
                                      [item.id]: !prev[item.id],
                                    }))
                                  }
                                  className="p-1 rounded hover:bg-slate-200/70 text-slate-500"
                                  title="Xem tồn kho từng biến thể"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              ) : (
                                <span className="w-5" />
                              )}
                              <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200/80 p-1 shrink-0 overflow-hidden">
                                <ProductImage
                                  src={item.thumbnail}
                                  alt={item.name}
                                  iconClassName="w-4 h-4 text-slate-300"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate max-w-[260px]">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {item.brand} • {formatVND(item.price)}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700">
                              {CATEGORY_MAP[item.category]?.shortLabel || 'Điện thoại'}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right text-slate-600 tabular-nums">
                            {item.soldCount}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${
                                item.stock <= 0
                                  ? 'bg-red-50 text-red-700'
                                  : item.stock <= 10
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {item.stock}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setStockDrafts((p) => ({
                                    ...p,
                                    [item.id]: Math.max(0, Number(p[item.id] ?? item.stock) - 1),
                                  }))
                                }
                                className="w-7 h-7 rounded border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-semibold"
                              >
                                -1
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={draft}
                                onChange={(e) =>
                                  setStockDrafts((p) => ({ ...p, [item.id]: e.target.value }))
                                }
                                className="w-16 h-7 px-2 rounded border border-slate-300 text-center text-xs font-semibold tabular-nums outline-none focus:border-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setStockDrafts((p) => ({
                                    ...p,
                                    [item.id]: Number(p[item.id] ?? item.stock) + 10,
                                  }))
                                }
                                className="px-2 h-7 rounded border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-semibold"
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                disabled={!dirty || savingId === item.id}
                                onClick={() => handleSaveProductStock(item, false)}
                                className="inline-flex items-center gap-1 px-2.5 h-7 rounded bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors"
                              >
                                {savingId === item.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Save className="w-3 h-3" />
                                )}
                                Lưu
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Variant Stock Row */}
                        {isExpanded && hasVariants && (
                          <tr key={`${item.id}-variants`} className="bg-slate-50/70">
                            <td colSpan={6} className="px-6 py-3">
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                  Tồn kho theo từng phiên bản ({item.variants.length})
                                </p>
                                <button
                                  type="button"
                                  disabled={savingId === item.id}
                                  onClick={() => handleSaveProductStock(item, true)}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                                >
                                  <Save className="w-3 h-3" /> Lưu &amp; đồng bộ tổng kho
                                </button>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {item.variants.map((v) => (
                                  <div
                                    key={v.id}
                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                                        style={{ backgroundColor: v.colorHex || '#1E293B' }}
                                      />
                                      <span className="truncate font-medium text-slate-800">
                                        {v.color} • {v.storage}
                                      </span>
                                    </div>
                                    <input
                                      type="number"
                                      min={0}
                                      value={variantDrafts[v.id] ?? v.stock}
                                      onChange={(e) =>
                                        setVariantDrafts((prev) => ({
                                          ...prev,
                                          [v.id]: e.target.value,
                                        }))
                                      }
                                      className="w-16 px-2 py-1 rounded border border-slate-300 text-center font-semibold tabular-nums outline-none focus:border-slate-900"
                                    />
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Branch Stock Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-2.5">Chi nhánh</th>
                  <th className="px-4 py-2.5">Sản phẩm</th>
                  <th className="px-4 py-2.5 text-right">Hiện có</th>
                  <th className="px-5 py-2.5 text-right">Điều chỉnh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableRowSkeleton cols={4} rows={6} />
                ) : branchStocks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-slate-400 text-xs">
                      Không có dữ liệu kho chi nhánh
                    </td>
                  </tr>
                ) : (
                  branchStocks.map((bs) => {
                    const draft = branchDrafts[bs.id] ?? bs.quantity;
                    const dirty = Number(draft) !== Number(bs.quantity);
                    return (
                      <tr key={bs.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-900">{bs.branchName}</p>
                          <p className="text-[11px] text-slate-400">{bs.branchCity}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded bg-slate-50 border border-slate-200/80 p-0.5 shrink-0 overflow-hidden">
                              <ProductImage
                                src={bs.productThumbnail}
                                alt={bs.productName}
                                iconClassName="w-4 h-4 text-slate-300"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-slate-800 truncate max-w-[260px]">
                                {bs.productName}
                              </p>
                              <p className="text-[11px] text-slate-400">{bs.productBrand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${
                              bs.quantity <= 0
                                ? 'bg-red-50 text-red-700'
                                : bs.quantity <= 3
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {bs.quantity}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              value={draft}
                              onChange={(e) =>
                                setBranchDrafts((p) => ({ ...p, [bs.id]: e.target.value }))
                              }
                              className="w-16 h-7 px-2 rounded border border-slate-300 text-center text-xs font-semibold tabular-nums outline-none focus:border-slate-900"
                            />
                            <button
                              type="button"
                              disabled={!dirty || savingId === `b-${bs.id}`}
                              onClick={() => handleSaveBranchStock(bs)}
                              className="inline-flex items-center gap-1 px-2.5 h-7 rounded bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold"
                            >
                              <Save className="w-3 h-3" /> Lưu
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
        )}
      </div>
    </div>
  );
}
