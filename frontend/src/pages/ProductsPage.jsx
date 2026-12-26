import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  RotateCcw,
  Zap,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import ProductCard from '../components/ProductCard';
import EmptyState from '../components/EmptyState';
import { ProductCardSkeleton } from '../components/Skeletons';
import { CATEGORY_MAP, getApiErrorMessage } from '../utils/format';

const DEFAULT_BRAND_OPTIONS = [
  'Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Realme', 'Vivo',
  'Anker', 'Baseus', 'Ugreen', 'Spigen', 'Belkin',
];
const CATEGORY_OPTIONS = [
  { key: '', label: 'Tất cả' },
  { key: 'PHONE', label: 'Điện thoại' },
  { key: 'ACCESSORY', label: 'Tất cả Phụ kiện' },
  { key: 'CASE', label: 'Ốp lưng' },
  { key: 'CHARGER', label: 'Cục sạc' },
  { key: 'CABLE', label: 'Dây sạc' },
  { key: 'POWER_BANK', label: 'Pin dự phòng' },
  { key: 'SCREEN_PROTECTOR', label: 'Kính cường lực' },
  { key: 'AUDIO', label: 'Tai nghe' },
];
const RAM_OPTIONS = ['8GB', '12GB', '16GB'];
const STORAGE_OPTIONS = ['128GB', '256GB', '512GB', '1TB'];
const PRICE_RANGES = [
  { label: 'Tất cả mức giá', min: '', max: '' },
  { label: 'Dưới 1 triệu', min: '', max: '1000000' },
  { label: '1 - 5 triệu', min: '1000000', max: '5000000' },
  { label: '5 - 15 triệu', min: '5000000', max: '15000000' },
  { label: '15 - 30 triệu', min: '15000000', max: '30000000' },
  { label: 'Trên 30 triệu', min: '30000000', max: '' },
];

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [brandOptions, setBrandOptions] = useState(DEFAULT_BRAND_OPTIONS);
  const [pageInfo, setPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Read filters from URL params
  const keyword = searchParams.get('keyword') || '';
  const brand = searchParams.get('brand') || '';
  const category = searchParams.get('category') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const ram = searchParams.get('ram') || '';
  const storage = searchParams.get('storage') || '';
  const flashSale = searchParams.get('flashSale') === 'true';
  const sortBy = searchParams.get('sortBy') || 'newest';
  const page = Number(searchParams.get('page') || 0);

  const [localKeyword, setLocalKeyword] = useState(keyword);

  useEffect(() => {
    axiosClient
      .get('/products/brands')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setBrandOptions(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLocalKeyword(keyword);
  }, [keyword]);

  const updateFilter = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    if (!('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const resetAllFilters = () => {
    setSearchParams({});
    setLocalKeyword('');
  };

  useEffect(() => {
    let mounted = true;
    const fetchProducts = async () => {
      setLoading(true);
      setError('');
      try {
        const params = {
          page,
          size: 9,
          sortBy,
        };
        if (keyword) params.keyword = keyword;
        if (brand) params.brand = brand;
        if (category) params.category = category;
        if (minPrice) params.minPrice = minPrice;
        if (maxPrice) params.maxPrice = maxPrice;
        if (ram) params.ram = ram;
        if (storage) params.storage = storage;
        if (flashSale) params.flashSale = true;

        const res = await axiosClient.get('/products', { params });
        if (mounted) {
          setProducts(res.data.content || []);
          setPageInfo({
            page: res.data.page || 0,
            totalPages: res.data.totalPages || 0,
            totalElements: res.data.totalElements || 0,
          });
        }
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchProducts();
    return () => {
      mounted = false;
    };
  }, [keyword, brand, category, minPrice, maxPrice, ram, storage, flashSale, sortBy, page]);

  const isAccessoryCategory = Boolean(category && category !== 'PHONE');
  const hasActiveFilters = Boolean(keyword || brand || category || minPrice || maxPrice || ram || storage || flashSale);

  const filterPanelContent = (
    <div className="space-y-6">
      {/* Search inside filters */}
      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
          Tìm kiếm nhanh
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateFilter({ keyword: localKeyword.trim() });
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localKeyword}
            onChange={(e) => setLocalKeyword(e.target.value)}
            placeholder="Tên máy, chip..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#2563EB] outline-none"
          />
        </form>
      </div>

      {/* Flash Sale Toggle */}
      <div>
        <button
          type="button"
          onClick={() => updateFilter({ flashSale: !flashSale })}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-bold transition-all ${
            flashSale
              ? 'bg-red-50 border-[#EF4444] text-[#EF4444]'
              : 'bg-white border-slate-200 text-slate-700 hover:border-red-300'
          }`}
        >
          <span className="flex items-center gap-2">
            <Zap className={`w-4 h-4 ${flashSale ? 'fill-[#EF4444]' : ''}`} />
            Chỉ xem Flash Sale
          </span>
          <span
            className={`w-9 h-5 rounded-full transition-colors p-0.5 flex items-center ${
              flashSale ? 'bg-[#EF4444] justify-end' : 'bg-slate-200 justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow" />
          </span>
        </button>
      </div>

      {/* Category */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
          Danh mục sản phẩm
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((c) => {
            const active = category.toUpperCase() === c.key;
            return (
              <button
                key={c.key || 'ALL'}
                type="button"
                onClick={() => updateFilter({ category: c.key, ram: '', storage: '' })}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-[#2563EB]'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
          Thương hiệu
        </h3>
        <div className="flex flex-wrap gap-2">
          {brandOptions.map((b) => {
            const active = brand.toLowerCase() === b.toLowerCase();
            return (
              <button
                key={b}
                type="button"
                onClick={() => updateFilter({ brand: active ? '' : b })}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-[#2563EB]'
                }`}
              >
                {b}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
          Khoảng giá
        </h3>
        <div className="space-y-1.5">
          {PRICE_RANGES.map((range) => {
            const active = minPrice === range.min && maxPrice === range.max;
            return (
              <button
                key={range.label}
                type="button"
                onClick={() => updateFilter({ minPrice: range.min, maxPrice: range.max })}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between ${
                  active
                    ? 'bg-blue-50 text-[#2563EB] font-bold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{range.label}</span>
                {active && <span className="w-2 h-2 rounded-full bg-[#2563EB]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* RAM & Storage (only relevant when viewing phones or all) */}
      {!isAccessoryCategory && (
        <>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Dung lượng RAM
            </h3>
            <div className="flex flex-wrap gap-2">
              {RAM_OPTIONS.map((r) => {
                const active = ram.toLowerCase() === r.toLowerCase();
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => updateFilter({ ram: active ? '' : r })}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Bộ nhớ trong (ROM)
            </h3>
            <div className="flex flex-wrap gap-2">
              {STORAGE_OPTIONS.map((s) => {
                const active = storage.toLowerCase() === s.toLowerCase();
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => updateFilter({ storage: active ? '' : s })}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {hasActiveFilters && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-rose-600 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Xóa tất cả bộ lọc
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {flashSale
              ? 'Flash Sale Hôm Nay'
              : brand && category
              ? `${CATEGORY_MAP[category.toUpperCase()]?.label || category} ${brand}`
              : brand
              ? `Sản phẩm thương hiệu ${brand}`
              : category
              ? CATEGORY_MAP[category.toUpperCase()]?.label || 'Sản phẩm'
              : keyword
              ? `Kết quả tìm kiếm: "${keyword}"`
              : 'Tất cả sản phẩm'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tìm thấy <strong className="text-slate-800">{pageInfo.totalElements}</strong> sản phẩm chính hãng
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 shadow-sm"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
            Bộ lọc
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Sắp xếp:</span>
            <select
              value={sortBy}
              onChange={(e) => updateFilter({ sortBy: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-[#2563EB] shadow-sm cursor-pointer"
            >
              <option value="newest">Mới nhất</option>
              <option value="price_asc">Giá: Thấp đến cao</option>
              <option value="price_desc">Giá: Cao đến thấp</option>
              <option value="popular">Bán chạy nhất</option>
              <option value="rating_desc">Đánh giá cao nhất</option>
              <option value="discount_desc">Giảm giá sâu nhất</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active filter pills */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {category && (
            <FilterChip
              label={`Danh mục: ${CATEGORY_MAP[category.toUpperCase()]?.label || category}`}
              onRemove={() => updateFilter({ category: '' })}
            />
          )}
          {brand && (
            <FilterChip label={`Hãng: ${brand}`} onRemove={() => updateFilter({ brand: '' })} />
          )}
          {(minPrice || maxPrice) && (
            <FilterChip
              label={`Giá: ${minPrice ? `${Number(minPrice) / 1e6}tr` : '0'} - ${
                maxPrice ? `${Number(maxPrice) / 1e6}tr` : '∞'
              }`}
              onRemove={() => updateFilter({ minPrice: '', maxPrice: '' })}
            />
          )}
          {ram && <FilterChip label={`RAM: ${ram}`} onRemove={() => updateFilter({ ram: '' })} />}
          {storage && (
            <FilterChip label={`ROM: ${storage}`} onRemove={() => updateFilter({ storage: '' })} />
          )}
          {flashSale && (
            <FilterChip label="Flash Sale" onRemove={() => updateFilter({ flashSale: false })} />
          )}
          {keyword && (
            <FilterChip label={`Từ khóa: ${keyword}`} onRemove={() => updateFilter({ keyword: '' })} />
          )}
          <button
            onClick={resetAllFilters}
            className="text-xs font-bold text-rose-600 hover:underline ml-1"
          >
            Xóa hết
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
            <div className="flex items-center gap-2 pb-4 mb-5 border-b border-slate-100">
              <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-sm font-extrabold text-slate-900">Bộ lọc sản phẩm</h2>
            </div>
            {filterPanelContent}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {error && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-700 font-medium mb-6">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Không tìm thấy điện thoại phù hợp"
              description="Thử điều chỉnh khoảng giá, dung lượng RAM/ROM hoặc xóa bớt bộ lọc để xem thêm nhiều mẫu điện thoại chính hãng khác."
              actionLabel="Xem tất cả sản phẩm"
              onAction={resetAllFilters}
              secondaryLabel="Săn Flash Sale"
              secondaryTo="/products?flashSale=true"
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {pageInfo.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    disabled={page <= 0}
                    onClick={() => updateFilter({ page: page - 1 })}
                    className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    aria-label="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {Array.from({ length: pageInfo.totalPages }).map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => updateFilter({ page: idx })}
                      className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${
                        idx === page
                          ? 'bg-[#2563EB] text-white shadow-md shadow-blue-500/25'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}

                  <button
                    disabled={page >= pageInfo.totalPages - 1}
                    onClick={() => updateFilter({ page: page + 1 })}
                    className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    aria-label="Trang sau"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-slate-900">Bộ lọc sản phẩm</h2>
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterPanelContent}
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] border border-blue-200 text-xs font-bold">
      {label}
      <button onClick={onRemove} className="hover:text-blue-900">
        <X className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}
