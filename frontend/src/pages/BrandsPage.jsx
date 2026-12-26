import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Smartphone, PlugZap, ArrowRight, Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import ProductImage from '../components/ProductImage';
import EmptyState from '../components/EmptyState';
import { BRAND_STYLES, CATEGORY_MAP, formatVND, getApiErrorMessage } from '../utils/format';

export default function BrandsPage() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('ALL'); // ALL | PHONE | ACCESSORY
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    axiosClient
      .get('/products/brands/overview')
      .then((res) => {
        if (mounted) setBrands(res.data || []);
      })
      .catch((err) => {
        if (mounted) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return brands.filter((b) => {
      if (tab === 'PHONE' && !b.hasPhones) return false;
      if (tab === 'ACCESSORY' && !b.hasAccessories) return false;
      if (search.trim() && !b.brand.toLowerCase().includes(search.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [brands, tab, search]);

  const phoneBrandCount = brands.filter((b) => b.hasPhones).length;
  const accessoryBrandCount = brands.filter((b) => b.hasAccessories).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-indigo-600 rounded-3xl p-7 sm:p-10 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-extrabold">
            <Award className="w-3.5 h-3.5 text-amber-300" />
            ĐỐI TÁC PHÂN PHỐI CHÍNH HÃNG
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Tất cả thương hiệu đang kinh doanh
          </h1>
          <p className="text-sm text-blue-100 leading-relaxed">
            Khám phá đầy đủ {brands.length} thương hiệu Điện thoại & Phụ kiện chính hãng (Anker, Baseus, Ugreen, Spigen, Belkin, Apple, Samsung, Xiaomi...) với cam kết nguyên seal và bảo hành điện tử 12 tháng.
          </p>
        </div>

        {/* Search Brand */}
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên thương hiệu..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-semibold outline-none shadow-md"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: `Tất cả hãng (${brands.length})`, icon: Award },
            { key: 'PHONE', label: `Hãng Điện thoại (${phoneBrandCount})`, icon: Smartphone },
            { key: 'ACCESSORY', label: `Hãng Phụ kiện (${accessoryBrandCount})`, icon: PlugZap },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-md shadow-blue-500/20'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <Link
          to="/products?category=ACCESSORY"
          className="text-sm font-bold text-[#F97316] hover:underline flex items-center gap-1"
        >
          Xem kho phụ kiện <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-700 font-semibold">
          {error}
        </div>
      )}

      {/* Brands Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Không tìm thấy thương hiệu phù hợp"
          description="Thử xóa từ khóa tìm kiếm hoặc chọn tab Tất cả hãng."
          actionLabel="Xem tất cả thương hiệu"
          onAction={() => {
            setTab('ALL');
            setSearch('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((b) => {
            const meta = BRAND_STYLES[b.brand] || {
              tagline: `Sản phẩm chính hãng ${b.brand}`,
              accent: 'from-[#2563EB] to-indigo-600',
            };
            const targetUrl =
              tab === 'ACCESSORY'
                ? `/products?brand=${encodeURIComponent(b.brand)}&category=ACCESSORY`
                : tab === 'PHONE'
                ? `/products?brand=${encodeURIComponent(b.brand)}&category=PHONE`
                : `/products?brand=${encodeURIComponent(b.brand)}`;

            return (
              <Link
                key={b.brand}
                to={targetUrl}
                className="group bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-xl hover:border-blue-300 hover:-translate-y-1 transition-all duration-300 p-5 flex items-center gap-4"
              >
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-b from-slate-50 to-white border border-slate-100 p-2 shrink-0 flex items-center justify-center overflow-hidden">
                  <ProductImage
                    src={b.sampleThumbnail}
                    alt={b.brand}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    iconClassName="w-9 h-9 text-slate-300"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-3 py-1 rounded-lg bg-gradient-to-r ${meta.accent} text-white text-xs font-extrabold tracking-wide shadow-xs`}
                    >
                      {b.brand}
                    </span>
                    <span className="text-xs font-extrabold text-[#2563EB] shrink-0">
                      {b.productCount} SP
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {meta.tagline}
                  </p>

                  {/* Category Tags */}
                  <div className="flex flex-wrap gap-1">
                    {b.categories?.slice(0, 3).map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold"
                      >
                        {CATEGORY_MAP[cat]?.shortLabel || cat}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-extrabold text-[#EF4444]">
                      {b.productCount > 0 && Number(b.minPrice) > 0
                        ? `Từ ${formatVND(b.minPrice)}`
                        : 'Sắp mở bán'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] group-hover:translate-x-0.5 transition-transform">
                      Xem SP <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
