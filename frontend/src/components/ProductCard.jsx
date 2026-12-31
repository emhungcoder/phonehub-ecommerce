import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Star, Zap, BadgePercent, Scale, Check, Heart } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCompare } from '../context/CompareContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import ProductImage from './ProductImage';
import { CATEGORY_MAP, formatVND } from '../utils/format';

export default function ProductCard({ product, showFlashProgress = false }) {
  const { addToCart } = useCart();
  const { isInCompare, toggleCompare, activeCategory } = useCompare();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();
  const compared = isInCompare(product.id);
  const wishlisted = isWishlisted(product.id);

  // Trích xuất các chấm màu (color swatches) duy nhất từ các phiên bản sản phẩm
  const colorSwatches = useMemo(() => {
    if (!product?.variants?.length) return [];
    const seen = new Map();
    for (const v of product.variants) {
      if (v.color && !seen.has(v.color)) {
        seen.set(v.color, { color: v.color, hex: v.colorHex || '#1E293B' });
      }
    }
    return Array.from(seen.values());
  }, [product?.variants]);

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock <= 0) {
      toast.error('Sản phẩm tạm thời hết hàng');
      return;
    }
    addToCart(product);
    toast.success(`Đã thêm "${product.name}" vào giỏ hàng`);
  };

  const handleToggleCompare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const result = toggleCompare(product);
    if (result === 'mismatch') {
      const activeLabel = CATEGORY_MAP[activeCategory]?.shortLabel || 'Điện thoại';
      const nextLabel = CATEGORY_MAP[(product.category || 'PHONE').toUpperCase()]?.shortLabel || 'Điện thoại';
      toast.error(
        `Đang so sánh ${activeLabel} — không thể thêm ${nextLabel} khác loại. Hãy xóa danh sách so sánh hiện tại trước.`
      );
    } else if (result === 'full') {
      toast.info('Chỉ có thể so sánh tối đa 3 sản phẩm cùng loại');
    } else if (result === 'added') {
      toast.success(`Đã thêm "${product.name}" vào bảng so sánh`);
    } else {
      toast.info(`Đã bỏ "${product.name}" khỏi so sánh`);
    }
  };

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const res = await toggleWishlist(product.id);
      if (res.requiresLogin) {
        toast.info('Vui lòng đăng nhập để lưu sản phẩm yêu thích');
        return;
      }
      if (res.wishlisted) {
        toast.success(`Đã lưu "${product.name}" vào Yêu thích`);
      } else {
        toast.info(`Đã bỏ "${product.name}" khỏi Yêu thích`);
      }
    } catch {
      toast.error('Không thể cập nhật danh sách yêu thích');
    }
  };

  const soldRatio = Math.min(92, Math.max(28, Math.round((product.soldCount || 30) / 5)));

  return (
    <Link
      to={`/products/${product.id}`}
      className="group bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-xl hover:border-blue-200/90 hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
    >
      {/* Square Studio Image Area */}
      <div className="relative aspect-square bg-gradient-to-b from-slate-50/90 via-white to-white p-5 flex items-center justify-center overflow-hidden">
        {/* Top Row: Discount & Installment Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 z-10 pointer-events-none">
          <div className="flex flex-col gap-1.5 items-start">
            {product.discountPercent > 0 && (
              <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-[#EF4444] to-[#F97316] text-white shadow-sm">
                {product.flashSale && <Zap className="w-3 h-3 fill-white" />}
                -{product.discountPercent}%
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50/95 text-[#2563EB] border border-blue-200/80 backdrop-blur-sm">
              <BadgePercent className="w-3 h-3" />
              Trả góp 0%
            </span>
          </div>

          <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-white/90 text-slate-600 border border-slate-200/80 shadow-xs">
              {product.brand}
            </span>
            <button
              type="button"
              onClick={handleToggleWishlist}
              aria-label={wishlisted ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
              title={wishlisted ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
              className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-xs backdrop-blur-sm transition-all ${
                wishlisted
                  ? 'bg-rose-50 border-rose-200 text-rose-500'
                  : 'bg-white/90 border-slate-200/80 text-slate-400 hover:text-rose-500 hover:border-rose-200'
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <ProductImage
          src={product.thumbnail}
          alt={product.name}
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300 ease-out"
        />

        {product.stock <= 0 && (
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1.5px] flex items-center justify-center">
            <span className="px-3.5 py-1.5 rounded-full bg-white text-slate-900 text-xs font-extrabold shadow-md">
              Tạm hết hàng
            </span>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="p-4 pt-3 flex flex-col flex-1 border-t border-slate-100/80">
        {/* Color Swatches + Rating Row */}
        <div className="flex items-center justify-between gap-2 mb-2 min-h-[20px]">
          <div className="flex items-center gap-1.5">
            {colorSwatches.slice(0, 4).map((sw) => (
              <span
                key={sw.color}
                title={sw.color}
                className="w-4 h-4 rounded-full border border-slate-300/90 shadow-inner ring-1 ring-white transition-transform group-hover:scale-110"
                style={{ backgroundColor: sw.hex }}
              />
            ))}
            {colorSwatches.length > 4 && (
              <span className="text-[10px] font-bold text-slate-400">
                +{colorSwatches.length - 4}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-xs shrink-0">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span className="font-bold text-slate-700">
              {Number(product.rating || 4.8).toFixed(1)}
            </span>
            <span className="text-slate-400 text-[11px]">({product.reviewCount || 0})</span>
          </div>
        </div>

        {/* Product Title */}
        <h3 className="text-sm sm:text-[15px] font-extrabold text-slate-900 group-hover:text-[#2563EB] transition-colors line-clamp-2 min-h-[42px] leading-snug">
          {product.name}
        </h3>

        {/* Mini Spec Chips */}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {product.ram && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
              {product.ram}
            </span>
          )}
          {product.storage && (
            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] text-[11px] font-bold">
              {product.storage}
            </span>
          )}
        </div>

        {/* Pricing */}
        <div className="mt-3 flex items-baseline flex-wrap gap-2">
          <span className="text-lg font-extrabold text-[#EF4444] tracking-tight">
            {formatVND(product.price)}
          </span>
          {product.originalPrice > product.price && (
            <span className="text-xs text-slate-400 line-through font-medium">
              {formatVND(product.originalPrice)}
            </span>
          )}
        </div>

        {/* Optional Flash Sale Progress Bar */}
        {showFlashProgress && (
          <div className="mt-3">
            <div className="relative h-4 bg-red-100/90 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#EF4444] to-[#F97316] rounded-full transition-all duration-500"
                style={{ width: `${soldRatio}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-white drop-shadow">
                🔥 Đã bán {product.soldCount || 40}+
              </span>
            </div>
          </div>
        )}

        {/* Quick Add + Compare Actions */}
        <div className="mt-auto pt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={product.stock <= 0}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-50/90 group-hover:bg-gradient-to-r group-hover:from-[#2563EB] group-hover:to-indigo-600 text-[#2563EB] group-hover:text-white group-hover:shadow-md group-hover:shadow-blue-500/20 disabled:opacity-50 text-xs sm:text-sm font-bold transition-all duration-200"
          >
            <ShoppingCart className="w-4 h-4" />
            Thêm vào giỏ
          </button>
          <button
            type="button"
            onClick={handleToggleCompare}
            title={compared ? 'Bỏ khỏi so sánh' : 'So sánh sản phẩm'}
            className={`p-2.5 rounded-xl border text-xs font-bold transition-all shrink-0 ${
              compared
                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                : 'bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-[#2563EB] border-slate-200'
            }`}
          >
            {compared ? <Check className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </Link>
  );
}
