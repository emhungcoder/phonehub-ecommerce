import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Star,
  ShoppingCart,
  Zap,
  ShieldCheck,
  Truck,
  RotateCcw,
  Check,
  Minus,
  Plus,
  Cpu,
  Smartphone,
  Camera,
  BatteryCharging,
  Wifi,
  HardDrive,
  BadgePercent,
  Scale,
  MessageCircle,
  Heart,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCompare } from '../context/CompareContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import { getRecentlyViewed, recordRecentlyViewed } from '../utils/recentlyViewed';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import InstallmentCalculator from '../components/product/InstallmentCalculator';
import PriceHistoryAndAlert from '../components/product/PriceHistoryAndAlert';
import BranchClickCollect from '../components/product/BranchClickCollect';
import AccessoryComboSection from '../components/product/AccessoryComboSection';
import ProductReviewsSection from '../components/product/ProductReviewsSection';
import { ProductDetailSkeleton } from '../components/Skeletons';
import { CATEGORY_MAP, formatVND, getApiErrorMessage } from '../utils/format';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, addAccessories } = useCart();
  const { isInCompare, toggleCompare, activeCategory } = useCompare();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImage, setActiveImage] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedStorage, setSelectedStorage] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    let mounted = true;

    const loadDetail = async () => {
      setLoading(true);
      setError('');
      try {
        const [detailRes, relatedRes] = await Promise.all([
          axiosClient.get(`/products/${id}`),
          axiosClient.get(`/products/${id}/related`),
        ]);
        if (!mounted) return;
        const p = detailRes.data;
        setProduct(p);
        setRelated(relatedRes.data || []);
        const userKey = user?.id || 'guest';
        const recentList = recordRecentlyViewed(p, userKey).filter((item) => item.id !== p.id);
        setRecentlyViewed(recentList.slice(0, 4));

        const imgs = p.images?.length > 0 ? p.images : [p.thumbnail].filter(Boolean);
        setActiveImage(p.thumbnail || imgs[0] || '');

        if (p.variants && p.variants.length > 0) {
          const defaultVar =
            p.variants.find((v) => v.storage === p.storage) || p.variants[0];
          setSelectedColor(defaultVar.color);
          setSelectedStorage(defaultVar.storage);
        } else {
          setSelectedColor('Tiêu chuẩn');
          setSelectedStorage(p.storage || '256GB');
        }
        setQuantity(1);
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err, 'Không tìm thấy sản phẩm'));
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadDetail();
    return () => {
      mounted = false;
    };
  }, [id]);

  // Distinct Colors and Storages from variants
  const colorOptions = useMemo(() => {
    if (!product?.variants?.length) return [];
    const map = new Map();
    product.variants.forEach((v) => {
      if (!map.has(v.color)) {
        map.set(v.color, { color: v.color, colorHex: v.colorHex });
      }
    });
    return Array.from(map.values());
  }, [product]);

  const storageOptions = useMemo(() => {
    if (!product?.variants?.length) return [];
    const map = new Map();
    product.variants.forEach((v) => {
      if (!map.has(v.storage)) {
        map.set(v.storage, { storage: v.storage, price: v.price });
      }
    });
    return Array.from(map.values());
  }, [product]);

  const activeVariant = useMemo(() => {
    if (!product?.variants?.length) return null;
    return (
      product.variants.find(
        (v) => v.color === selectedColor && v.storage === selectedStorage
      ) ||
      product.variants.find((v) => v.storage === selectedStorage) ||
      product.variants[0]
    );
  }, [product, selectedColor, selectedStorage]);

  const displayPrice = Number(activeVariant?.price ?? product?.price ?? 0);
  const displayOriginalPrice = Number(
    activeVariant?.originalPrice ?? product?.originalPrice ?? displayPrice
  );
  const displayDiscount =
    displayOriginalPrice > displayPrice
      ? Math.round(((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100)
      : 0;
  const availableStock = Number(activeVariant?.stock ?? product?.stock ?? 0);

  const gallery = useMemo(() => {
    if (!product) return [];
    if (product.gallery?.length) {
      return product.gallery;
    }
    const list = product.images?.length ? product.images : [product.thumbnail];
    return list.filter(Boolean).map((url, idx) => ({ id: idx, url, color: null, thumbnail: url === product.thumbnail }));
  }, [product]);

  // Tự chuyển ảnh sang phiên bản màu tương ứng nếu ảnh đó có gắn màu
  useEffect(() => {
    if (!selectedColor || !product?.gallery?.length) return;
    const matched = product.gallery.find(
      (g) => g.color && g.color.toLowerCase() === selectedColor.toLowerCase()
    );
    if (matched?.url) {
      setActiveImage(matched.url);
    }
  }, [selectedColor, product]);

  const handleAdd = (buyNow = false) => {
    if (!product) return;
    if (availableStock <= 0) {
      toast.error('Phiên bản này hiện đã hết hàng');
      return;
    }
    addToCart(product, {
      color: activeVariant?.color || selectedColor,
      colorHex: activeVariant?.colorHex || '#1E293B',
      storage: activeVariant?.storage || selectedStorage,
      price: displayPrice,
      originalPrice: displayOriginalPrice,
      stock: availableStock,
      quantity,
    });

    if (buyNow) {
      navigate('/checkout');
    } else {
      toast.success(
        `Đã thêm ${quantity}x ${product.name} (${selectedStorage}) vào giỏ hàng`
      );
    }
  };

  const handleAddCombo = (selectedAccessories) => {
    if (!product) return;
    handleAdd(false);
    addAccessories(selectedAccessories);
    toast.success(`Đã thêm máy + ${selectedAccessories.length} phụ kiện Combo (-15%) vào giỏ!`);
  };

  if (loading) return <ProductDetailSkeleton />;

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-bold text-slate-800">{error || 'Không tìm thấy sản phẩm'}</p>
        <Link
          to="/products"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-bold"
        >
          Quay lại danh sách điện thoại
        </Link>
      </div>
    );
  }

  const specs = [
    { icon: Smartphone, label: 'Màn hình', value: product.screen },
    { icon: Cpu, label: 'Chip xử lý', value: product.chipset },
    { icon: HardDrive, label: 'RAM / Bộ nhớ', value: `${product.ram || '-'} / ${selectedStorage || product.storage || '-'}` },
    { icon: Camera, label: 'Camera sau', value: product.rearCamera },
    { icon: Camera, label: 'Camera trước', value: product.frontCamera },
    { icon: BatteryCharging, label: 'Pin & Sạc', value: product.battery },
    { icon: Smartphone, label: 'Hệ điều hành', value: product.os },
    { icon: Wifi, label: 'Kết nối', value: product.connectivity },
  ].filter((s) => s.value);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-10">
      {/* Breadcrumb */}
      <nav className="flex items-center flex-wrap gap-1.5 text-xs sm:text-sm text-slate-500">
        <Link to="/" className="hover:text-[#2563EB]">
          Trang chủ
        </Link>
        <ChevronRight className="w-4 h-4" />
        <Link to="/products" className="hover:text-[#2563EB]">
          Điện thoại
        </Link>
        <ChevronRight className="w-4 h-4" />
        <Link
          to={`/products?brand=${encodeURIComponent(product.brand)}`}
          className="hover:text-[#2563EB]"
        >
          {product.brand}
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="font-semibold text-slate-800 truncate">{product.name}</span>
      </nav>

      {/* Main Product Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-8 animate-fade-in-up">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Left: Interactive Gallery */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative aspect-square rounded-2xl bg-gradient-to-b from-slate-50/90 via-white to-slate-50/50 border border-slate-200/70 p-6 flex items-center justify-center overflow-hidden group">
              <div className="absolute top-4 left-4 flex flex-col gap-1.5 z-10 pointer-events-none">
                {displayDiscount > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#EF4444] to-[#F97316] text-white text-xs font-extrabold shadow-sm">
                    {product.flashSale && <Zap className="w-3.5 h-3.5 fill-white" />}
                    Giảm {displayDiscount}%
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50/95 text-[#2563EB] border border-blue-200/80 text-[11px] font-bold">
                  <BadgePercent className="w-3.5 h-3.5" />
                  Trả góp 0%
                </span>
              </div>

              <ProductImage
                src={activeImage}
                alt={product.name}
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                iconClassName="w-20 h-20 text-slate-300"
              />

              {/* Prev / Next Gallery Arrows */}
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = Math.max(0, gallery.findIndex((g) => g.url === activeImage));
                      const nextIdx = (curIdx - 1 + gallery.length) % gallery.length;
                      setActiveImage(gallery[nextIdx].url);
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 hover:text-[#2563EB] shadow-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                    aria-label="Ảnh trước"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = Math.max(0, gallery.findIndex((g) => g.url === activeImage));
                      const nextIdx = (curIdx + 1) % gallery.length;
                      setActiveImage(gallery[nextIdx].url);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 hover:text-[#2563EB] shadow-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                    aria-label="Ảnh tiếp theo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                {gallery.map((item, idx) => (
                  <button
                    key={item.id ?? idx}
                    type="button"
                    onClick={() => setActiveImage(item.url)}
                    title={item.color ? `Màu ${item.color}` : `Ảnh ${idx + 1}`}
                    className={`relative aspect-square rounded-xl p-1.5 bg-slate-50 border-2 transition-all overflow-hidden ${
                      activeImage === item.url
                        ? 'border-[#2563EB] shadow-sm ring-2 ring-blue-100'
                        : 'border-slate-200/70 hover:border-blue-300'
                    }`}
                  >
                    <ProductImage
                      src={item.url}
                      alt={`${product.name} ${idx + 1}`}
                      iconClassName="w-6 h-6 text-slate-300"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Configuration & Purchase */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-extrabold">
                  {product.brand}
                </span>
                {product.flashSale && (
                  <span className="px-3 py-1 rounded-full bg-red-50 text-[#EF4444] text-xs font-extrabold flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 fill-[#EF4444]" /> Flash Sale
                  </span>
                )}
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    availableStock > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {availableStock > 0 ? `Còn ${availableStock} máy` : 'Tạm hết hàng'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const st = toggleCompare(product);
                  if (st === 'mismatch') {
                    const activeLabel = CATEGORY_MAP[activeCategory]?.shortLabel || 'Điện thoại';
                    const nextLabel = CATEGORY_MAP[(product.category || 'PHONE').toUpperCase()]?.shortLabel || 'Điện thoại';
                    toast.error(
                      `Đang so sánh ${activeLabel} — không thể thêm ${nextLabel} khác loại. Hãy xóa danh sách so sánh hiện tại trước.`
                    );
                  } else if (st === 'full') toast.info('Chỉ có thể so sánh tối đa 3 sản phẩm cùng loại');
                  else if (st === 'added') toast.success(`Đã thêm "${product.name}" vào so sánh`);
                  else toast.info('Đã bỏ khỏi danh sách so sánh');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  isInCompare(product.id)
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#2563EB] border-slate-200'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                {isInCompare(product.id) ? 'Đang so sánh' : '+ So sánh'}
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {product.name}
            </h1>

            {/* Rating & Sold */}
            <div className="flex items-center flex-wrap gap-4 mt-2.5 text-sm">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(product.rating || 5)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200'
                    }`}
                  />
                ))}
                <span className="font-bold text-slate-800 ml-1">
                  {Number(product.rating || 4.8).toFixed(1)}
                </span>
              </div>
              <span className="text-slate-400">|</span>
              <span className="text-slate-500">{product.reviewCount || 0} đánh giá</span>
              <span className="text-slate-400">|</span>
              <span className="text-slate-500">Đã bán {product.soldCount || 0}</span>
            </div>

            {/* Dynamic Price Box */}
            <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-50/80 via-slate-50 to-orange-50/60 border border-slate-200/80">
              <div className="flex items-baseline flex-wrap gap-3">
                <span className="text-3xl sm:text-4xl font-extrabold text-[#EF4444]">
                  {formatVND(displayPrice)}
                </span>
                {displayOriginalPrice > displayPrice && (
                  <>
                    <span className="text-base sm:text-lg text-slate-400 line-through font-semibold">
                      {formatVND(displayOriginalPrice)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#EF4444] text-white text-xs font-extrabold">
                      Tiết kiệm {formatVND(displayOriginalPrice - displayPrice)}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                Đã bao gồm VAT • Hỗ trợ trả góp 0% qua thẻ tín dụng
              </p>
            </div>

            {/* Storage Selector */}
            {storageOptions.length > 0 && (
              <div className="mt-6">
                <p className="text-sm font-bold text-slate-800 mb-2.5">
                  Chọn dung lượng:{' '}
                  <span className="text-[#2563EB]">{selectedStorage}</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {storageOptions.map((opt) => {
                    const active = selectedStorage === opt.storage;
                    const variantForPrice = product.variants.find(
                      (v) => v.storage === opt.storage && v.color === selectedColor
                    ) || opt;
                    return (
                      <button
                        key={opt.storage}
                        type="button"
                        onClick={() => setSelectedStorage(opt.storage)}
                        className={`relative p-3 rounded-xl border-2 text-left transition-all ${
                          active
                            ? 'border-[#2563EB] bg-blue-50/70 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-blue-300'
                        }`}
                      >
                        {active && (
                          <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        <p className="text-sm font-extrabold text-slate-900">{opt.storage}</p>
                        <p className="text-xs font-bold text-[#EF4444] mt-0.5">
                          {formatVND(variantForPrice.price)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Color Selector */}
            {colorOptions.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-bold text-slate-800 mb-2.5">
                  Chọn màu sắc:{' '}
                  <span className="text-[#2563EB]">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {colorOptions.map((c) => {
                    const active = selectedColor === c.color;
                    return (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => setSelectedColor(c.color)}
                        className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all ${
                          active
                            ? 'border-[#2563EB] bg-blue-50/70 text-[#2563EB]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-slate-300 shadow-inner shrink-0"
                          style={{ backgroundColor: c.colorHex || '#1E293B' }}
                        />
                        {c.color}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Action Buttons */}
            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center justify-between sm:justify-start border border-slate-200 rounded-xl bg-slate-50 px-2 py-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-slate-600 hover:text-[#2563EB] disabled:opacity-40"
                  disabled={quantity <= 1}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-extrabold text-slate-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                  className="p-2 text-slate-600 hover:text-[#2563EB] disabled:opacity-40"
                  disabled={quantity >= availableStock}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={availableStock <= 0}
                onClick={() => handleAdd(false)}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl border-2 border-[#2563EB] text-[#2563EB] hover:bg-blue-50 disabled:opacity-50 font-extrabold text-sm transition-all"
              >
                <ShoppingCart className="w-5 h-5" />
                Thêm vào giỏ
              </button>

              <button
                type="button"
                disabled={availableStock <= 0}
                onClick={() => handleAdd(true)}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-105 disabled:opacity-50 text-white font-extrabold text-sm shadow-lg shadow-orange-500/25 transition-all"
              >
                <Zap className="w-5 h-5 fill-white" />
                Mua ngay
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('phonehub:open-chat-with-product', {
                      detail: {
                        product,
                        color: selectedColor,
                        storage: selectedStorage,
                        price: displayPrice,
                      },
                    })
                  )
                }
                className="flex-1 min-w-[200px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-slate-700 hover:text-[#2563EB] text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat tư vấn sản phẩm này
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await toggleWishlist(product.id);
                    if (res.requiresLogin) {
                      toast.info('Vui lòng đăng nhập để lưu sản phẩm yêu thích');
                      return;
                    }
                    if (res.wishlisted) toast.success('Đã lưu vào danh sách Yêu thích');
                    else toast.info('Đã bỏ khỏi danh sách Yêu thích');
                  } catch {
                    toast.error('Không thể cập nhật Yêu thích');
                  }
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl border text-xs font-bold transition-colors ${
                  isWishlisted(product.id)
                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-rose-200 hover:text-rose-500'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted(product.id) ? 'fill-current' : ''}`} />
                {isWishlisted(product.id) ? 'Đã thích' : 'Yêu thích'}
              </button>
            </div>

            {/* Service perks */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5 border-t border-slate-100">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                Bảo hành chính hãng 12 tháng
              </div>
              <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                Freeship toàn quốc từ 5 triệu
              </div>
              <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600">
                <RotateCcw className="w-4 h-4 text-[#F97316] shrink-0" />
                1 đổi 1 lỗi NSX trong 30 ngày
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Description & Technical Specifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Description */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 sm:p-7">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4">
            Đặc điểm nổi bật
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
            {product.description || 'Sản phẩm chính hãng nguyên seal, đầy đủ phụ kiện từ nhà sản xuất.'}
          </p>
        </div>

        {/* Specifications Table */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 sm:p-7">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4">
            Thông số kỹ thuật
          </h2>
          <div className="rounded-2xl border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
            {specs.map((spec, idx) => {
              const Icon = spec.icon;
              return (
                <div
                  key={spec.label}
                  className={`grid grid-cols-12 gap-3 px-4 py-3 text-sm ${
                    idx % 2 === 0 ? 'bg-slate-50/70' : 'bg-white'
                  }`}
                >
                  <div className="col-span-5 sm:col-span-4 flex items-center gap-2 font-semibold text-slate-600">
                    <Icon className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>{spec.label}</span>
                  </div>
                  <div className="col-span-7 sm:col-span-8 font-medium text-slate-900">
                    {spec.value}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Combo Accessories (-15%) */}
      <AccessoryComboSection productId={product.id} onAddCombo={handleAddCombo} />

      {/* Installment 0% Calculator & 30-Day Price History + Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-5">
          <InstallmentCalculator
            price={displayPrice}
            onBuyInstallment={() => handleAdd(true)}
          />
        </div>
        <div className="lg:col-span-7">
          <PriceHistoryAndAlert productId={product.id} currentPrice={displayPrice} />
        </div>
      </div>

      {/* Branch Stocks & 24h Click & Collect */}
      <BranchClickCollect
        productId={product.id}
        productName={product.name}
        selectedColor={selectedColor}
        selectedStorage={selectedStorage}
      />

      {/* Verified Purchase Reviews + Real Photos */}
      <ProductReviewsSection productId={product.id} />

      {/* Related Products */}
      {related.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold text-slate-900 mb-5">
            Sản phẩm tương tự
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed Products */}
      {recentlyViewed.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold text-slate-900 mb-5">
            Sản phẩm bạn vừa xem
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewed.map((item) => (
              <ProductCard key={`recent-${item.id}`} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
