import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from 'recharts';
import {
  Scale,
  Plus,
  X,
  Trophy,
  ShoppingCart,
  Share2,
  CheckCircle2,
  Search,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useCompare } from '../context/CompareContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProductImage from '../components/ProductImage';
import EmptyState from '../components/EmptyState';
import { formatVND, getApiErrorMessage } from '../utils/format';

const CHART_COLORS = ['#2563EB', '#F97316', '#10B981'];

export default function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { compareItems } = useCompare();
  const { addToCart } = useCart();
  const toast = useToast();

  const [allProducts, setAllProducts] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  // Parse IDs from URL (?ids=1,2,3) or fall back to CompareContext
  const idsFromUrl = useMemo(() => {
    const raw = searchParams.get('ids');
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 3);
  }, [searchParams]);

  // Sync context IDs into URL when user lands on /compare without query
  useEffect(() => {
    if (idsFromUrl.length === 0 && compareItems.length >= 2) {
      setSearchParams({ ids: compareItems.map((p) => p.id).join(',') }, { replace: true });
    }
  }, [idsFromUrl.length, compareItems, setSearchParams]);

  // Load catalog for product picker
  useEffect(() => {
    axiosClient
      .get('/products', { params: { size: 40 } })
      .then((res) => setAllProducts(res.data?.content || []))
      .catch(() => {});
  }, []);

  // Load comparison report from backend
  useEffect(() => {
    if (idsFromUrl.length < 2) {
      setData(null);
      return;
    }
    let mounted = true;
    setLoading(true);
    axiosClient
      .get('/compare', { params: { ids: idsFromUrl.join(',') } })
      .then((res) => {
        if (mounted) setData(res.data);
      })
      .catch((err) => {
        if (mounted) toast.error(getApiErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [idsFromUrl.join(',')]);

  const updateIds = (nextIds) => {
    const clean = Array.from(new Set(nextIds)).slice(0, 3);
    if (clean.length === 0) {
      setSearchParams({});
    } else {
      setSearchParams({ ids: clean.join(',') });
    }
  };

  const handleAddProduct = (productId) => {
    if (idsFromUrl.includes(productId)) return;
    updateIds([...idsFromUrl, productId]);
    setPickerOpen(false);
  };

  const handleRemoveProduct = (productId) => {
    updateIds(idsFromUrl.filter((id) => id !== productId));
  };

  const handleShareLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    toast.success('Đã sao chép đường dẫn so sánh!');
  };

  const radarChartData = useMemo(() => {
    if (!data?.radarData || !data?.products) return [];
    return data.radarData.map((row) => {
      const point = { metric: row.metric };
      data.products.forEach((p) => {
        point[`p_${p.id}`] = row.scores?.[p.id] ?? 0;
      });
      return point;
    });
  }, [data]);

  const visibleRows = useMemo(() => {
    if (!data?.specRows) return [];
    return onlyDiff ? data.specRows.filter((r) => r.different) : data.specRows;
  }, [data, onlyDiff]);

  const filteredPickerProducts = allProducts.filter(
    (p) =>
      !idsFromUrl.includes(p.id) &&
      (p.name.toLowerCase().includes(pickerQuery.toLowerCase()) ||
        p.brand.toLowerCase().includes(pickerQuery.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-extrabold mb-2">
            <Scale className="w-3.5 h-3.5" />
            CÔNG CỤ SO SÁNH PRO
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            So sánh điện thoại chuyên sâu
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Đặt 2–3 mẫu máy cạnh nhau với biểu đồ Radar 5 tiêu chí và tự động làm nổi bật thông số trội hơn
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {idsFromUrl.length >= 2 && (
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] text-slate-700 hover:text-[#2563EB] text-xs sm:text-sm font-bold shadow-sm transition-all"
            >
              <Share2 className="w-4 h-4" />
              Chia sẻ link
            </button>
          )}
          {idsFromUrl.length < 3 && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 hover:brightness-105"
            >
              <Plus className="w-4 h-4" />
              Thêm máy so sánh ({idsFromUrl.length}/3)
            </button>
          )}
        </div>
      </div>

      {/* Empty / Needs 2 phones state */}
      {idsFromUrl.length < 2 ? (
        <div className="space-y-6">
          <EmptyState
            icon={Scale}
            title={
              idsFromUrl.length === 1
                ? 'Chọn thêm ít nhất 1 điện thoại nữa để bắt đầu so sánh'
                : 'Chọn 2–3 mẫu điện thoại để so sánh trực quan'
            }
            description="Bạn có thể bấm nút Thêm máy so sánh bên dưới hoặc chọn nhanh các cặp flagship phổ biến."
            actionLabel="Chọn điện thoại so sánh"
            onAction={() => setPickerOpen(true)}
          />

          {/* Quick Suggested Comparisons */}
          {allProducts.length >= 3 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
              <h3 className="text-sm font-extrabold text-slate-900 mb-4">
                Gợi ý kèo so sánh hot nhất
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => updateIds([allProducts[0].id, allProducts[2].id])}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 text-left transition-all flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {allProducts[0].name} vs {allProducts[2].name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Đại chiến Flagship đầu bảng</p>
                  </div>
                  <Scale className="w-5 h-5 text-[#2563EB] shrink-0" />
                </button>
                {allProducts.length >= 5 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateIds([allProducts[0].id, allProducts[2].id, allProducts[4].id])
                    }
                    className="p-4 rounded-2xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 text-left transition-all flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        So sánh bộ 3: {allProducts[0].brand} • {allProducts[2].brand} •{' '}
                        {allProducts[4].brand}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Đọ sức Camera, Pin, Hiệu năng & Màn hình
                      </p>
                    </div>
                    <Scale className="w-5 h-5 text-[#F97316] shrink-0" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : loading || !data ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : (
        <>
          {/* Product Header Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.products.map((p, idx) => (
              <div
                key={p.id}
                className="relative bg-white rounded-2xl border-2 shadow-sm p-5 flex flex-col items-center text-center"
                style={{ borderColor: `${CHART_COLORS[idx]}40` }}
              >
                <span
                  className="absolute top-3 left-3 w-3 h-3 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[idx] }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveProduct(p.id)}
                  className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Bỏ máy này"
                >
                  <X className="w-4 h-4" />
                </button>

                <Link to={`/products/${p.id}`} className="w-36 h-36 p-2 mb-3">
                  <ProductImage src={p.thumbnail} alt={p.name} />
                </Link>
                <span className="text-[11px] font-bold uppercase text-slate-400">{p.brand}</span>
                <Link
                  to={`/products/${p.id}`}
                  className="text-base font-extrabold text-slate-900 hover:text-[#2563EB] mt-0.5 line-clamp-1"
                >
                  {p.name}
                </Link>
                <p className="text-lg font-extrabold text-[#EF4444] mt-1">
                  {formatVND(p.price)}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(p);
                    toast.success(`Đã thêm "${p.name}" vào giỏ hàng`);
                  }}
                  className="mt-4 w-full py-2.5 rounded-xl bg-blue-50 hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Thêm vào giỏ
                </button>
              </div>
            ))}

            {data.products.length < 3 && (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="min-h-[260px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] hover:bg-blue-50/30 flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-[#2563EB] transition-all"
              >
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <Plus className="w-6 h-6" />
                </div>
                <span className="text-sm font-bold">Thêm điện thoại thứ 3</span>
              </button>
            )}
          </div>

          {/* 5-Criteria Radar Chart (Recharts) */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Biểu đồ Radar 5 tiêu chí đánh giá
                </h2>
                <p className="text-xs text-slate-500">
                  Thang điểm 0–100 chuẩn hóa dựa trên cấu hình thực tế & giá bán tại PhoneHub
                </p>
              </div>
            </div>

            <div className="w-full h-[340px] sm:h-[390px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarChartData} outerRadius="72%">
                  <PolarGrid stroke="#E2E8F0" />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fill: '#334155', fontSize: 12, fontWeight: 700 }}
                  />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
                  {data.products.map((p, idx) => (
                    <Radar
                      key={p.id}
                      name={p.name}
                      dataKey={`p_${p.id}`}
                      stroke={CHART_COLORS[idx]}
                      fill={CHART_COLORS[idx]}
                      fillOpacity={0.22}
                      strokeWidth={2.5}
                    />
                  ))}
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Specs Comparison Table + Toggle Only Differences */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-slate-900">Bảng so sánh chi tiết</h2>

              {/* Toggle Switch: Only show differences */}
              <button
                type="button"
                onClick={() => setOnlyDiff((v) => !v)}
                className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                  onlyDiff
                    ? 'bg-blue-50 border-[#2563EB] text-[#2563EB]'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                }`}
              >
                <span>Chỉ hiện điểm khác biệt</span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors ${
                    onlyDiff ? 'bg-[#2563EB] justify-end' : 'bg-slate-200 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/50 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-extrabold uppercase text-slate-500 w-44">
                      Thông số
                    </th>
                    {data.products.map((p, idx) => (
                      <th key={p.id} className="px-5 py-3.5 text-sm font-extrabold text-slate-900">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full mr-2"
                          style={{ backgroundColor: CHART_COLORS[idx] }}
                        />
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3.5 font-bold text-slate-600 align-top">
                        {row.label}
                      </td>
                      {data.products.map((p) => {
                        const isWinner = row.winnerIds?.includes(p.id);
                        return (
                          <td
                            key={p.id}
                            className={`px-5 py-3.5 align-top transition-colors ${
                              isWinner
                                ? 'bg-emerald-50/70 text-emerald-900 font-bold'
                                : 'text-slate-700'
                            }`}
                          >
                            <div className="flex items-start gap-1.5">
                              {isWinner && (
                                <Trophy className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              )}
                              <span>{row.values?.[p.id] || '-'}</span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Product Picker Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[82vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-fade-in-up">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Chọn điện thoại để so sánh</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Tìm tên máy hoặc hãng..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:bg-white focus:border-[#2563EB]"
                />
              </div>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 p-2">
              {filteredPickerProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleAddProduct(p.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-blue-50/70 text-left transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-50 p-1 shrink-0 overflow-hidden">
                    <ProductImage src={p.thumbnail} alt={p.name} iconClassName="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                    <p className="text-xs font-extrabold text-[#EF4444]">{formatVND(p.price)}</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-slate-300" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
