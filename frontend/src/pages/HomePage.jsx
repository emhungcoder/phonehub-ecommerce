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
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import ProductCard from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Skeletons';
import { BRANDS_LIST, getApiErrorMessage } from '../utils/format';

const HERO_SLIDES = [
  {
    id: 1,
    badge: 'SIÊU PHẨM MỚI 2026',
    title: 'iPhone 16 Pro Max',
    subtitle: 'Khung Titan Sa Mạc đẳng cấp • Chip A18 Pro bứt phá hiệu năng • Nút Camera Control chuyên nghiệp.',
    priceText: 'Chỉ từ 32.990.000₫',
    ctaLabel: 'Mua ngay hôm nay',
    ctaLink: '/products?brand=Apple',
    secondaryLink: '/products?flashSale=true',
    image: '/phones/iphone-16-pro-max-1.svg',
    bgClass: 'from-[#1E3A8A] via-[#2563EB] to-indigo-600',
  },
  {
    id: 2,
    badge: 'GALAXY AI ĐỈNH CAO',
    title: 'Samsung Galaxy S24 Ultra',
    subtitle: 'Camera 200MP Zoom Quang 5x • Bút S-Pen quyền năng • Giảm sốc lên đến 6.500.000₫ trong tuần lễ Flash Sale.',
    priceText: 'Chỉ từ 27.490.000₫',
    ctaLabel: 'Khám phá Samsung',
    ctaLink: '/products?brand=Samsung',
    secondaryLink: '/products',
    image: '/phones/samsung-s24-ultra-1.svg',
    bgClass: 'from-slate-900 via-blue-900 to-[#2563EB]',
  },
  {
    id: 3,
    badge: 'FLASH SALE CUỐI TUẦN',
    title: 'Săn Deal Flagship Giảm Tới 25%',
    subtitle: 'Xiaomi 14 Ultra Leica, Realme GT 6, Redmi Note 13 Pro+ 5G cùng hàng loạt quà tặng chính hãng.',
    priceText: 'Trả góp 0% • Freeship toàn quốc',
    ctaLabel: 'Săn Flash Sale ngay',
    ctaLink: '/products?flashSale=true',
    secondaryLink: '/products',
    image: '/phones/xiaomi-14-ultra-1.svg',
    bgClass: 'from-[#EF4444] via-[#F97316] to-amber-500',
  },
];

const TRUST_ITEMS = [
  {
    icon: ShieldCheck,
    title: 'Chính hãng 100%',
    desc: 'Nguyên seal VAT, bảo hành 12 tháng toàn quốc',
    color: 'text-[#2563EB] bg-blue-50',
  },
  {
    icon: Truck,
    title: 'Giao hàng siêu tốc',
    desc: 'Miễn phí vận chuyển cho đơn từ 5 triệu',
    color: 'text-emerald-600 bg-emerald-50',
  },
  {
    icon: RotateCcw,
    title: 'Đổi trả 30 ngày',
    desc: '1 đổi 1 nhanh chóng nếu có lỗi nhà sản xuất',
    color: 'text-[#F97316] bg-orange-50',
  },
  {
    icon: CreditCard,
    title: 'Thanh toán linh hoạt',
    desc: 'Hỗ trợ COD, chuyển khoản & VNPay QR tiện lợi',
    color: 'text-violet-600 bg-violet-50',
  },
];

export default function HomePage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [flashSale, setFlashSale] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Countdown timer for Flash Sale (resets daily at midnight)
  const [countdown, setCountdown] = useState({ hours: 3, minutes: 45, seconds: 20 });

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
        const [flashRes, featRes] = await Promise.all([
          axiosClient.get('/products/flash-sale'),
          axiosClient.get('/products/featured'),
        ]);
        if (mounted) {
          setFlashSale(flashRes.data || []);
          setFeatured(featRes.data || []);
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
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className="space-y-12 pb-8">
      {/* HERO SLIDER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div
          className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${currentSlide.bgClass} text-white shadow-xl transition-all duration-500`}
        >
          {/* Decorative background circles */}
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-6 sm:px-10 lg:px-14 py-10 lg:py-14 min-h-[380px] sm:min-h-[420px]">
            <div className="lg:col-span-7 space-y-5 z-10">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs font-extrabold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                {currentSlide.badge}
              </span>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12]">
                {currentSlide.title}
              </h1>

              <p className="text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                {currentSlide.subtitle}
              </p>

              <p className="text-lg sm:text-xl font-extrabold text-amber-300">
                {currentSlide.priceText}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={currentSlide.ctaLink}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-110 text-white font-bold text-sm shadow-lg shadow-orange-950/25 transition-all"
                >
                  {currentSlide.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white font-bold text-sm transition-all"
                >
                  Xem tất cả máy
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 flex items-center justify-center z-10">
              <div className="w-56 sm:w-64 lg:w-72 aspect-square rounded-3xl bg-white/15 backdrop-blur-md p-4 border border-white/25 shadow-2xl">
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="w-full h-full object-contain drop-shadow-xl"
                />
              </div>
            </div>
          </div>

          {/* Slider Arrows */}
          <button
            onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-sm items-center justify-center text-white transition-all"
            aria-label="Slide trước"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-sm items-center justify-center text-white transition-all"
            aria-label="Slide tiếp theo"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Dots */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setSlideIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* QUICK BRAND BAR */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Chọn nhanh theo thương hiệu
          </h2>
          <Link
            to="/products"
            className="text-sm font-semibold text-[#2563EB] hover:underline flex items-center gap-1"
          >
            Tất cả hãng <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {BRANDS_LIST.map((b) => (
            <Link
              key={b.name}
              to={`/products?brand=${encodeURIComponent(b.name)}`}
              className="group bg-white rounded-2xl p-4 border border-slate-200/80 shadow-card hover:border-[#2563EB] hover:shadow-card-hover hover:-translate-y-0.5 transition-all flex flex-col items-start gap-2"
            >
              <div
                className={`px-3 py-1 rounded-lg bg-gradient-to-r ${b.accent} text-white text-xs font-extrabold tracking-wide shadow-sm`}
              >
                {b.name}
              </div>
              <p className="text-xs text-slate-500 group-hover:text-slate-700 font-medium line-clamp-1">
                {b.tagline}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Error banner if backend is offline */}
      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-700 font-medium">
            {error}
          </div>
        </div>
      )}

      {/* FLASH SALE SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-br from-rose-50 via-orange-50/70 to-amber-50/50 border border-orange-200/70 p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#EF4444] to-[#F97316] text-white flex items-center justify-center shadow-md shadow-orange-500/25">
                  <Flame className="w-5 h-5 fill-white" />
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                    FLASH SALE GIÁ SỐC
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Số lượng có hạn — Săn ngay kẻo lỡ!
                  </p>
                </div>
              </div>

              {/* Countdown Timer */}
              <div className="flex items-center gap-1.5 sm:ml-4">
                <span className="text-xs font-semibold text-slate-500 mr-1">Kết thúc sau:</span>
                {[pad(countdown.hours), pad(countdown.minutes), pad(countdown.seconds)].map(
                  (unit, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <span className="w-9 h-9 rounded-xl bg-slate-900 text-white font-extrabold text-sm flex items-center justify-center shadow">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#EF4444] text-[#EF4444] hover:text-white border border-red-200 text-sm font-bold shadow-sm transition-all self-start sm:self-auto"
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

      {/* FEATURED PRODUCTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Sản phẩm nổi bật
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Những mẫu flagship được khách hàng yêu thích nhất tại PhoneHub
              </p>
            </div>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#2563EB] text-[#2563EB] hover:text-white border border-blue-200 text-sm font-bold shadow-sm transition-all"
          >
            Xem thêm
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading
            ? [1, 2, 3, 4, 5, 6, 7, 8].map((i) => <ProductCardSkeleton key={i} />)
            : featured.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      {/* TRUST HIGHLIGHTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-card flex items-start gap-4"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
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
