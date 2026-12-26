import { Link } from 'react-router-dom';
import { ShoppingCart, Star, Zap } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { FALLBACK_PHONE_IMG, formatVND } from '../utils/format';

export default function ProductCard({ product, showFlashProgress = false }) {
  const { addToCart } = useCart();
  const toast = useToast();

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

  const soldRatio = Math.min(92, Math.max(28, Math.round((product.soldCount || 30) / 5)));

  return (
    <Link
      to={`/products/${product.id}`}
      className="group bg-white rounded-2xl border border-slate-200/80 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
    >
      {/* Image Box */}
      <div className="relative bg-gradient-to-b from-slate-50 to-white p-4 pt-6 flex items-center justify-center aspect-[4/3.6] overflow-hidden">
        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10 pointer-events-none">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/90 text-slate-700 border border-slate-200/80 shadow-sm">
            {product.brand}
          </span>
          {product.discountPercent > 0 && (
            <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-[#EF4444] to-[#F97316] text-white shadow-sm">
              {product.flashSale && <Zap className="w-3 h-3 fill-white" />}
              -{product.discountPercent}%
            </span>
          )}
        </div>

        <img
          src={product.thumbnail || FALLBACK_PHONE_IMG}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_PHONE_IMG;
          }}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
        />

        {product.stock <= 0 && (
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-white text-slate-900 text-xs font-bold shadow">
              Tạm hết hàng
            </span>
          </div>
        )}
      </div>

      {/* Info Box */}
      <div className="p-4 flex flex-col flex-1">
        {/* Mini spec chips */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {product.ram && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
              RAM {product.ram}
            </span>
          )}
          {product.storage && (
            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] text-[11px] font-semibold">
              {product.storage}
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-[#2563EB] transition-colors line-clamp-2 min-h-[42px]">
          {product.name}
        </h3>

        {/* Rating */}
        <div className="flex items-center gap-1.5 mt-2">
          <div className="flex items-center gap-0.5 text-amber-400">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            <span className="text-xs font-bold text-slate-700 ml-0.5">
              {Number(product.rating || 4.8).toFixed(1)}
            </span>
          </div>
          <span className="text-xs text-slate-400">
            ({product.reviewCount || 0} đánh giá)
          </span>
        </div>

        {/* Price */}
        <div className="mt-3 flex items-baseline flex-wrap gap-2">
          <span className="text-lg font-extrabold text-[#EF4444]">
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
            <div className="relative h-4 bg-red-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#EF4444] to-[#F97316] rounded-full"
                style={{ width: `${soldRatio}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white drop-shadow">
                Đã bán {product.soldCount || 40}+
              </span>
            </div>
          </div>
        )}

        {/* Quick Add CTA */}
        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={product.stock <= 0}
          className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-50 hover:bg-[#2563EB] text-[#2563EB] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-bold transition-all duration-200"
        >
          <ShoppingCart className="w-4 h-4" />
          Thêm vào giỏ
        </button>
      </div>
    </Link>
  );
}
