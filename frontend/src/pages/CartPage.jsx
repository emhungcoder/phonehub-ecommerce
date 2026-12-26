import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  Truck,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProductImage from '../components/ProductImage';
import EmptyState from '../components/EmptyState';
import { formatVND } from '../utils/format';

export default function CartPage() {
  const {
    items,
    accessories,
    subtotal,
    totalSavings,
    shippingFee,
    total,
    freeShippingThreshold,
    updateQuantity,
    removeFromCart,
    removeAccessory,
    clearCart,
  } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const remainingForFreeShip = Math.max(0, freeShippingThreshold - subtotal);

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <EmptyState
          icon={ShoppingCart}
          title="Giỏ hàng của bạn đang trống"
          description="Hãy khám phá hàng loạt mẫu flagship mới nhất từ Apple, Samsung, Xiaomi với ưu đãi Flash Sale và trả góp 0%."
          actionLabel="Khám phá điện thoại ngay"
          actionTo="/products"
          secondaryLabel="Xem Flash Sale"
          secondaryTo="/products?flashSale=true"
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Giỏ hàng của bạn
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Bạn đang có <strong className="text-slate-800">{items.length}</strong> dòng sản phẩm trong giỏ
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearCart();
            toast.info('Đã làm trống giỏ hàng');
          }}
          className="text-xs sm:text-sm font-semibold text-slate-500 hover:text-rose-600 transition-colors"
        >
          Xóa tất cả
        </button>
      </div>

      {/* Free shipping progress banner */}
      <div className="mb-6 bg-white rounded-2xl border border-blue-100 p-4 flex items-center gap-3 shadow-sm">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
          <Truck className="w-5 h-5" />
        </div>
        <div className="flex-1">
          {remainingForFreeShip === 0 ? (
            <p className="text-sm font-bold text-emerald-700">
              Tuyệt vời! Đơn hàng của bạn được Miễn phí vận chuyển toàn quốc.
            </p>
          ) : (
            <p className="text-sm font-semibold text-slate-700">
              Mua thêm <strong className="text-[#2563EB]">{formatVND(remainingForFreeShip)}</strong> để được Miễn phí vận chuyển!
            </p>
          )}
          <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2563EB] to-emerald-500 rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left: Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => (
            <div
              key={item.key}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center"
            >
              <Link
                to={`/products/${item.productId}`}
                className="w-24 h-24 rounded-xl bg-slate-50 border border-slate-100 p-2 shrink-0 flex items-center justify-center overflow-hidden"
              >
                <ProductImage src={item.thumbnail} alt={item.name} iconClassName="w-8 h-8 text-slate-300" />
              </Link>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/products/${item.productId}`}
                      className="text-base font-bold text-slate-900 hover:text-[#2563EB] transition-colors line-clamp-1"
                    >
                      {item.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: item.colorHex || '#1E293B' }}
                        />
                        {item.color}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-xs font-bold text-[#2563EB]">
                        {item.storage}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      removeFromCart(item.key);
                      toast.info(`Đã xóa "${item.name}" khỏi giỏ hàng`);
                    }}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    aria-label="Xóa sản phẩm"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-base sm:text-lg font-extrabold text-[#EF4444]">
                      {formatVND(item.price)}
                    </span>
                    {item.originalPrice > item.price && (
                      <span className="text-xs text-slate-400 line-through ml-2">
                        {formatVND(item.originalPrice)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                        className="p-2 text-slate-600 hover:text-[#2563EB]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-bold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        disabled={item.quantity >= (item.maxStock || 99)}
                        className="p-2 text-slate-600 hover:text-[#2563EB] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[110px]">
                      <p className="text-[11px] text-slate-400">Thành tiền</p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {formatVND(item.price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Selected Combo Accessories (-15%) */}
          {accessories.length > 0 && (
            <div className="bg-orange-50/60 rounded-2xl border border-orange-200/70 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Phụ kiện Combo mua kèm (Giảm 15%)
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold">
                  -15%
                </span>
              </div>
              <div className="divide-y divide-orange-200/50">
                {accessories.map((acc) => (
                  <div key={acc.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{acc.name}</p>
                      <div className="flex items-center gap-2 text-xs mt-0.5">
                        <span className="font-extrabold text-[#EF4444]">
                          {formatVND(acc.comboPrice)}
                        </span>
                        <span className="text-slate-400 line-through">
                          {formatVND(acc.originalPrice)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAccessory(acc.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      aria-label="Bỏ phụ kiện"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Summary */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-5">
            <h2 className="text-lg font-extrabold text-slate-900">Tóm tắt đơn hàng</h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Tạm tính</span>
                <span className="font-bold text-slate-900">{formatVND(subtotal)}</span>
              </div>
              {totalSavings > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Tiết kiệm khuyến mãi</span>
                  <span className="font-bold">-{formatVND(totalSavings)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Phí vận chuyển</span>
                <span className="font-bold text-slate-900">
                  {shippingFee === 0 ? (
                    <span className="text-emerald-600">Miễn phí</span>
                  ) : (
                    formatVND(shippingFee)
                  )}
                </span>
              </div>

              <div className="border-t border-slate-100 pt-3 flex items-baseline justify-between">
                <span className="text-base font-extrabold text-slate-900">Tổng thanh toán</span>
                <span className="text-2xl font-extrabold text-[#EF4444]">
                  {formatVND(total)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-105 text-white font-extrabold text-sm shadow-lg shadow-orange-500/25 transition-all"
            >
              Tiến hành thanh toán
              <ArrowRight className="w-4 h-4" />
            </button>

            <Link
              to="/products"
              className="block w-full text-center py-2.5 text-sm font-bold text-[#2563EB] hover:bg-blue-50 rounded-xl transition-colors"
            >
              Tiếp tục mua thêm
            </Link>

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Cam kết 100% sản phẩm chính hãng, hỗ trợ kiểm hàng trước khi nhận.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
