import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Zap,
  ShieldCheck,
  Truck,
  CreditCard,
  RotateCcw,
  ArrowRight,
  Flame,
  Award,
  Sparkles,
  BadgePercent,
  Repeat2,
  PlugZap,
  Smartphone,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import { HeroBentoSkeleton, ProductCardSkeleton } from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { getRecentlyViewed } from '../utils/recentlyViewed';
import {
  ACCESSORY_CATEGORIES,
  BRANDS_LIST,
  BRAND_STYLES,
  formatVND,
  getApiErrorMessage,
} from '../utils/format';

const HERO_SLIDES = [
  {
    id: 1,
    badge: 'SIÊU PHẨM MỚI 2026',
    title: 'iPhone 16 Pro Max',
    subtitle:
      'Khung Titan Cấp 5 đẳng cấp • Chip Apple A18 Pro vượt trội • Camera Fusion 48MP & nút Camera Control hoàn toàn mới.',
    priceText: 'Chỉ từ 32.990.000₫',
    ctaLabel: 'Mua ngay hôm nay',
    ctaLink: '/products?brand=Apple',
    matchBrand: 'Apple',
    bgClass: 'from-[#1E3A8A] via-[#2563EB] to-indigo-600',
  },
  {
    id: 2,
    badge: 'GALAXY AI ĐỈNH CAO',
    title: 'Samsung Galaxy S24 Ultra',
    subtitle:
      'Camera 200MP Zoom Quang 5x • Bút S-Pen quyền năng • Giảm sốc lên đến 6.500.000₫ trong tuần lễ công nghệ.',
    priceText: 'Chỉ từ 27.490.000₫',
    ctaLabel: 'Khám phá Samsung',
    ctaLink: '/products?brand=Samsung',
    matchBrand: 'Samsung',
    bgClass: 'from-slate-900 via-blue-900 to-[#2563EB]',
  },
  {
    id: 3,
    badge: 'FLASH SALE CUỐI TUẦN',
    title: 'Săn Deal Flagship Giảm Tới 25%',
    subtitle:
      'Xiaomi 14 Ultra Leica, Realme GT 6, Redmi Note 13 Pro+ 5G cùng ưu đãi trả góp 0% và miễn phí vận chuyển.',
    priceText: 'Trả góp 0% • Freeship toàn quốc',
    ctaLabel: 'Săn Flash Sale ngay',
    ctaLink: '/products?flashSale=true',
    matchBrand: 'Xiaomi',
    bgClass: 'from-[#EF4444] via-[#F97316] to-amber-500',
  },
];

const TRUST_ITEMS = [
  {
    icon: ShieldCheck,
    title: 'Chính hãng 100%',
    desc: 'Nguyên seal VAT, bảo hành điện tử 12 tháng toàn quốc',
    color: 'text-[#2563EB] bg-blue-50',
  },
  {
    icon: Truck,
    title: 'Giao hàng siêu tốc',
    desc: 'Miễn phí vận chuyển cho đơn từ 5 triệu đồng',
    color: 'text-emerald-600 bg-emerald-50',
  },
  {
    icon: RotateCcw,
    title: 'Đổi mới 30 ngày',
    desc: '1 đổi 1 nhanh chóng nếu phát sinh lỗi nhà sản xuất',
    color: 'text-[#F97316] bg-orange-50',
  },
  {
    icon: CreditCard,
    title: 'Trả góp 0% linh hoạt',
    desc: 'Hỗ trợ COD, VNPay QR và trả góp 0% lãi suất',
    color: 'text-indigo-600 bg-indigo-50',
  },
];

export default function HomePage() {
  const { user } = useAuth();
  const [slideIdx, setSlideIdx] = useState(0);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [flashSale, setFlashSale] = useState([]);
  const [featuredPhones, setFeaturedPhones] = useState([]);
  const [featuredAccessories, setFeaturedAccessories] = useState([]);
  const [phoneBrands, setPhoneBrands] = useState(BRANDS_LIST);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState({ hours: 3, minutes: 45, seconds: 20 });

  useEffect(() => {
    setRecentlyViewed(getRecentlyViewed(user?.id || 'guest'));
  }, [user?.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 4, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadHomeData = async () => {
      setLoading(true);
      setError('');
      try {
        const [flashRes, featPhonesRes, featAccRes, brandsRes] = await Promise.all([
          axiosClient.get('/products/flash-sale', { params: { category: 'PHONE' } }),
          axiosClient.get('/products/featured', { params: { category: 'PHONE' } }),
          axiosClient.get('/products/featured', { params: { category: 'ACCESSORY' } }),
          axiosClient.get('/brands', { params: { type: 'PHONE' } }).catch(() => ({ data: [] })),
        ]);
        if (mounted) {
          setFlashSale(flashRes.data || []);
          setFeaturedPhones(featPhonesRes.data || []);
          setFeaturedAccessories(featAccRes.data || []);
          const apiBrands = brandsRes.data || [];
          if (apiBrands.length > 0) {
            setPhoneBrands(
              apiBrands.slice(0, 6).map((b) => ({
                name: b.name,
                tagline:
                  b.tagline ||
                  BRAND_STYLES[b.name]?.tagline ||
                  `Điện thoại ${b.name} chính hãng`,
                accent: BRAND_STYLES[b.name]?.accent || 'from-[#2563EB] to-indigo-600',
              }))
            );
          }
        }
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadHomeData();
    return () => {
      mounted = false;
    };
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];
  const allLoadedPhones = [...flashSale, ...featuredPhones];
  const slideProduct =
    allLoadedPhones.find(
      (p) => p.brand?.toLowerCase() === currentSlide.matchBrand?.toLowerCase()
    ) ||
    allLoadedPhones[slideIdx] ||
    allLoadedPhones[0];
  const slideImage = slideProduct?.thumbnail || '';
  const slidePriceText = slideProduct
    ? `Chỉ từ ${formatVND(slideProduct.price)}`
    : currentSlide.priceText;

  // Dynamic smartphone products for right-side Bento promo cards (strictly phones!)
  const hotDealProduct = flashSale[0] || featuredPhones[0];
  const flagshipPromoProduct =
    featuredPhones.find((p) => p.id !== hotDealProduct?.id) ||
    featuredPhones[1] ||
    featuredPhones[0];

  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className="space-y-12 pb-10 animate-fade-in-up">
      {/* HERO SECTION - MODERN BENTO GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {loading && allLoadedPhones.length === 0 ? (
          <HeroBentoSkeleton />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Main Hero Slider (8 cols) */}
            <div
              className={`lg:col-span-8 relative rounded-2xl overflow-hidden bg-gradient-to-br ${currentSlide.bgClass} text-white shadow-sm hover:shadow-xl transition-all duration-500 flex flex-col justify-center min-h-[360px] sm:min-h-[420px]`}
            >
              {/* Soft ambient lighting */}
              <div className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />

              <div className="relative grid grid-cols-1 md:grid-cols-12 items-center gap-6 px-12 sm:px-14 py-9 sm:py-11">
                <div className="md:col-span-7 space-y-4 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-extrabold tracking-wider uppercase">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    {currentSlide.badge}
                  </span>

                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.15]">
                    {currentSlide.title}
                  </h1>

                  <p className="text-xs sm:text-sm text-white/90 leading-relaxed line-clamp-3">
                    {currentSlide.subtitle}
                  </p>

                  <p className="text-lg sm:text-xl font-extrabold text-amber-300">
                    {slidePriceText}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to={slideProduct ? `/products/${slideProduct.id}` : currentSlide.ctaLink}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-110 text-white font-extrabold text-sm shadow-lg shadow-orange-950/25 transition-all"
                    >
                      {currentSlide.ctaLabel}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/products"
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white font-bold text-sm transition-all"
                    >
                      Xem tất cả
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-5 flex items-center justify-center z-10">
                  <div className="w-48 sm:w-56 lg:w-60 aspect-square rounded-2xl bg-white/15 backdrop-blur-md p-4 border border-white/25 shadow-2xl overflow-hidden flex items-center justify-center">
                    <ProductImage
                      src={slideImage}
                      alt={slideProduct?.name || currentSlide.title}
                      className="w-full h-full object-contain drop-shadow-xl"
                      iconClassName="w-20 h-20 text-white/40"
                    />
                  </div>
                </div>
              </div>

              {/* Slider Arrows */}
              <button
                type="button"
                onClick={() =>
                  setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                }
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-sm items-center justify-center text-white transition-all"
                aria-label="Slide trước"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-sm items-center justify-center text-white transition-all"
                aria-label="Slide tiếp theo"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Dots */}
              <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-2">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            {/* Right Bento Promo Stack (4 cols) */}
            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              {/* Bento Card 1: Hot Flash Sale Deal */}
              <Link
                to={hotDealProduct ? `/products/${hotDealProduct.id}` : '/products?flashSale=true'}
                className="group relative rounded-2xl bg-gradient-to-br from-orange-50 via-white to-rose-50 border border-orange-200/80 p-5 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-between gap-4 overflow-hidden"
              >
                <div className="space-y-2 z-10 min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#EF4444] to-[#F97316] text-white text-[10px] font-extrabold uppercase tracking-wide shadow-xs">
                    <Flame className="w-3 h-3 fill-white" />
                    Deal Sốc Hôm Nay
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[#EF4444] transition-colors line-clamp-1">
                    {hotDealProduct?.name || 'Săn Flash Sale'}
                  </h3>
                  {hotDealProduct ? (
                    <div className="space-y-0.5">
                      <p className="text-base font-extrabold text-[#EF4444]">
                        {formatVND(hotDealProduct.price)}
                      </p>
                      {hotDealProduct.discountPercent > 0 && (
                        <p className="text-xs font-bold text-orange-600">
                          Giảm ngay {hotDealProduct.discountPercent}%
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Ưu đãi giới hạn trong ngày</p>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#EF4444] pt-1">
                    Săn ngay <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>

                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white/90 border border-orange-100 p-2 shrink-0 shadow-sm flex items-center justify-center">
                  <ProductImage
                    src={hotDealProduct?.thumbnail}
                    alt={hotDealProduct?.name || 'Flash Sale'}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    iconClassName="w-10 h-10 text-orange-300"
                  />
                </div>
              </Link>

              {/* Bento Card 2: 0% Installment + Trade-in */}
              <Link
                to={
                  flagshipPromoProduct
                    ? `/products/${flagshipPromoProduct.id}`
                    : '/products'
                }
                className="group relative rounded-2xl bg-gradient-to-br from-blue-50 via-white to-indigo-50 border border-blue-200/80 p-5 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-between gap-4 overflow-hidden"
              >
                <div className="space-y-2 z-10 min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wide shadow-xs">
                    <BadgePercent className="w-3 h-3" />
                    Trả góp 0% • Thu cũ
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[#2563EB] transition-colors line-clamp-1">
                    {flagshipPromoProduct?.name || 'Lên đời Flagship 0%'}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 flex items-center gap-1">
                    <Repeat2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    <span>Trợ giá thu cũ đến 3 triệu, duyệt hồ sơ nhanh 5 phút</span>
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2563EB] pt-1">
                    Khám phá <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>

                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white/90 border border-blue-100 p-2 shrink-0 shadow-sm flex items-center justify-center">
                  <ProductImage
                    src={flagshipPromoProduct?.thumbnail}
                    alt={flagshipPromoProduct?.name || 'Flagship'}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    iconClassName="w-10 h-10 text-blue-300"
                  />
                </div>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* QUICK BRAND BAR */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Chọn nhanh theo thương hiệu
          </h2>
          <Link
            to="/brands"
            className="text-sm font-bold text-[#2563EB] hover:underline flex items-center gap-1"
          >
            Tất cả hãng <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {phoneBrands.map((b) => (
            <Link
              key={b.name}
              to={`/products?brand=${encodeURIComponent(b.name)}`}
              className="group bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm hover:border-[#2563EB] hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col items-start gap-2.5"
            >
              <div
                className={`px-3 py-1 rounded-lg bg-gradient-to-r ${b.accent} text-white text-xs font-extrabold tracking-wide shadow-sm`}
              >
                {b.name}
              </div>
              <p className="text-xs text-slate-500 group-hover:text-slate-800 font-medium line-clamp-1 transition-colors">
                {b.tagline}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Error Banner */}
      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-700 font-semibold">
            {error}
          </div>
        </div>
      )}

      {/* FLASH SALE SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-br from-rose-50/90 via-orange-50/60 to-amber-50/50 border border-orange-200/70 p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EF4444] to-[#F97316] text-white flex items-center justify-center shadow-md shadow-orange-500/25">
                  <Flame className="w-6 h-6 fill-white" />
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    FLASH SALE GIÁ SỐC
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Ưu đãi chớp nhoáng mỗi ngày — Số lượng có hạn
                  </p>
                </div>
              </div>

              {/* Countdown Timer */}
              <div className="flex items-center gap-1.5 sm:ml-4">
                <span className="text-xs font-bold text-slate-500 mr-1">Kết thúc sau:</span>
                {[pad(countdown.hours), pad(countdown.minutes), pad(countdown.seconds)].map(
                  (unit, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <span className="w-9 h-9 rounded-xl bg-slate-900 text-white font-extrabold text-sm flex items-center justify-center shadow-sm">
                        {unit}
                      </span>
                      {i < 2 && <span className="font-extrabold text-slate-800">:</span>}
                    </div>
                  )
                )}
              </div>
            </div>

            <Link
              to="/products?flashSale=true"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-gradient-to-r hover:from-[#EF4444] hover:to-[#F97316] text-[#EF4444] hover:text-white border border-red-200 text-sm font-bold shadow-sm transition-all self-start sm:self-auto"
            >
              <Zap className="w-4 h-4 fill-current" />
              Xem tất cả deal
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {loading
              ? [1, 2, 3, 4].map((i) => <ProductCardSkeleton key={i} />)
              : flashSale.slice(0, 4).map((product) => (
                  <ProductCard key={product.id} product={product} showFlashProgress />
                ))}
          </div>
        </div>
      </section>

      {/* FEATURED PHONES (DEDICATED FLAGSHIP SPOTLIGHT) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-[#2563EB] flex items-center justify-center border border-blue-200/70">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Điện thoại nổi bật
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Những mẫu smartphone flagship được săn đón nhiều nhất tại PhoneHub
              </p>
            </div>
          </div>

          <Link
            to="/products?category=PHONE&sortBy=popular"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#2563EB] text-[#2563EB] hover:text-white border border-blue-200 text-sm font-bold shadow-sm transition-all shrink-0"
          >
            Xem tất cả điện thoại
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading
            ? [1, 2, 3, 4, 5, 6, 7, 8].map((i) => <ProductCardSkeleton key={i} />)
            : featuredPhones.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      {/* FEATURED ACCESSORIES (SEPARATE SPOTLIGHT) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-100 text-[#F97316] flex items-center justify-center border border-orange-200/70">
              <PlugZap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Phụ kiện nổi bật
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Ốp lưng Spigen/Apple, Sạc nhanh Anker/Ugreen/Baseus, Pin dự phòng, Cáp &amp; Cường lực
              </p>
            </div>
          </div>

          <Link
            to="/products?category=ACCESSORY&sortBy=popular"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F97316] text-[#F97316] hover:text-white border border-orange-200 text-sm font-bold shadow-sm transition-all shrink-0"
          >
            Xem tất cả phụ kiện
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* 6 Quick Accessory Category Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ACCESSORY_CATEGORIES.map((cat) => (
            <Link
              key={cat.key}
              to={`/products?category=${cat.key}`}
              className="group bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm hover:border-[#2563EB] hover:shadow-lg hover:-translate-y-0.5 transition-all"
            >
              <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#2563EB] transition-colors">
                {cat.label}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{cat.desc}</p>
            </Link>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          featuredAccessories.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredAccessories.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )
        )}
      </section>

      {/* RECENTLY VIEWED PRODUCTS */}
      {recentlyViewed.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Sản phẩm bạn đã xem gần đây
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Tiếp tục cân nhắc những mẫu máy &amp; phụ kiện bạn vừa tham khảo
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewed.slice(0, 4).map((product) => (
              <ProductCard key={`recent-${product.id}`} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* TRUST HIGHLIGHTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-lg transition-all duration-300 flex items-start gap-4"
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
