import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  User,
  Smartphone,
  Menu,
  X,
  LogOut,
  Package,
  LayoutDashboard,
  ChevronDown,
  Zap,
  Sparkles,
  ArrowUpRight,
  Scale,
  ShieldCheck,
  PlugZap,
  Award,
  Home,
  Repeat2,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useOrderNotifications } from '../context/OrderNotificationContext';
import { useCart } from '../context/CartContext';
import { useCompare } from '../context/CompareContext';
import { useToast } from '../context/ToastContext';
import ProductImage from './ProductImage';
import { formatVND } from '../utils/format';

export default function Header() {
  const { user, isAuthenticated, isAdmin, roleLabel, logout } = useAuth();
  const { unreadCount: orderUnreadCount, markAllAsRead: markOrderNotificationsRead } = useOrderNotifications();
  const { cartCount } = useCart();
  const { compareCount, compareUrl } = useCompare();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searching, setSearching] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchRef = useRef(null);
  const accountRef = useRef(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountOpen(false);
    setShowSuggestions(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setShowSuggestions(false);
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await axiosClient.get('/products/suggestions', {
          params: { keyword: trimmed },
        });
        setSuggestions(res.data || []);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    setShowSuggestions(false);
    if (trimmed) {
      navigate(`/products?keyword=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const handleLogout = () => {
    logout();
    setAccountOpen(false);
    toast.info('Đã đăng xuất tài khoản');
    navigate('/');
  };

  const searchParams = new URLSearchParams(location.search);
  const activeCategory = (searchParams.get('category') || '').toUpperCase();
  const isFlashSaleActive = searchParams.get('flashSale') === 'true';
  const isPhonesActive =
    location.pathname === '/products' &&
    !isFlashSaleActive &&
    (activeCategory === 'PHONE' || activeCategory === '');
  const isAccessoriesActive =
    location.pathname === '/products' &&
    !isFlashSaleActive &&
    activeCategory !== '' &&
    activeCategory !== 'PHONE';

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 shadow-sm supports-[backdrop-filter]:bg-white/80">
      {/* Top gradient promo bar */}
      <div className="bg-gradient-to-r from-[#2563EB] via-blue-600 to-indigo-600 text-white text-[11px] sm:text-xs py-1.5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <p className="flex items-center gap-1.5 font-medium truncate">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">
              Freeship toàn quốc đơn từ 5 triệu • Trả góp 0% lãi suất • Bảo hành điện tử 12 tháng
            </span>
          </p>
          <div className="hidden md:flex items-center gap-3 text-blue-100 shrink-0 whitespace-nowrap">
            <span className="font-semibold text-white">Hotline: 1900 6868</span>
            <span className="opacity-50">|</span>
            <Link to="/trade-in" className="hover:text-amber-200 font-semibold transition-colors">
              Thu cũ đổi mới trợ giá 3 triệu
            </Link>
          </div>
        </div>
      </div>

      {/* Tier 1: Logo + Spacious Smart Search + Actions */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 group-hover:scale-105 transition-all">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="leading-tight whitespace-nowrap">
              <span className="text-xl font-extrabold tracking-tight text-slate-900">
                Phone
                <span className="bg-gradient-to-r from-[#2563EB] to-indigo-600 bg-clip-text text-transparent">
                  Hub
                </span>
              </span>
              <span className="hidden sm:block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Authorized Store
              </span>
            </div>
          </Link>

          {/* Spacious Smart Live Search */}
          <div ref={searchRef} className="relative flex-1 max-w-xl hidden sm:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Tìm iPhone 16 Pro Max, S24 Ultra, củ sạc Anker, pin dự phòng..."
                className="w-full pl-11 pr-10 py-2.5 bg-slate-100/85 hover:bg-slate-100 focus:bg-white border border-slate-200/80 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 rounded-2xl text-sm text-slate-800 placeholder:text-slate-400 outline-none transition-all"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                  }}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition-colors"
                  aria-label="Xóa từ khóa"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            {/* Live Product Suggestions Dropdown */}
            {showSuggestions && query.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden z-50 animate-fade-in-up">
                {searching ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl skeleton-shimmer shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 rounded skeleton-shimmer w-3/4" />
                          <div className="h-3 rounded skeleton-shimmer w-1/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : suggestions.length > 0 ? (
                  <div>
                    <div className="px-4 py-2 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <span>Sản phẩm gợi ý</span>
                      <span>{suggestions.length} kết quả</span>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {suggestions.map((item) => (
                        <Link
                          key={item.id}
                          to={`/products/${item.id}`}
                          onClick={() => setShowSuggestions(false)}
                          className="group flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50/60 transition-colors"
                        >
                          <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 p-1 shrink-0 overflow-hidden">
                            <ProductImage
                              src={item.thumbnail}
                              alt={item.name}
                              iconClassName="w-5 h-5 text-slate-300"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-800 group-hover:text-[#2563EB] truncate transition-colors">
                              {item.name}
                            </p>
                            <div className="flex items-center flex-wrap gap-2 mt-0.5">
                              <span className="text-xs font-extrabold text-[#EF4444]">
                                {formatVND(item.price)}
                              </span>
                              {item.originalPrice > item.price && (
                                <span className="text-[11px] text-slate-400 line-through">
                                  {formatVND(item.originalPrice)}
                                </span>
                              )}
                              {item.discountPercent > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-red-50 text-[#EF4444] text-[10px] font-extrabold">
                                  -{item.discountPercent}%
                                </span>
                              )}
                            </div>
                          </div>
                          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#2563EB] shrink-0 transition-colors" />
                        </Link>
                      ))}
                    </div>
                    <button
                      onClick={handleSearchSubmit}
                      className="w-full py-2.5 text-center text-xs font-bold text-[#2563EB] bg-blue-50/70 hover:bg-blue-100/70 transition-colors border-t border-slate-100"
                    >
                      Xem tất cả kết quả cho &ldquo;{query.trim()}&rdquo; →
                    </button>
                  </div>
                ) : (
                  <div className="p-6 text-center space-y-1">
                    <p className="text-sm font-bold text-slate-700">Không tìm thấy sản phẩm</p>
                    <p className="text-xs text-slate-400">
                      Thử tìm với từ khóa khác như iPhone, Samsung, Anker, Baseus...
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* My Orders Direct Button (Outside Account Menu) */}
            {!isAdmin && (
              <Link
                to="/orders"
                onClick={markOrderNotificationsRead}
                title="Đơn hàng của tôi"
                aria-label="Đơn hàng của tôi"
                className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl border transition-all whitespace-nowrap shrink-0 ${
                  location.pathname === '/orders'
                    ? 'bg-blue-50 border-blue-200 text-[#2563EB]'
                    : 'bg-slate-50 hover:bg-blue-50 border-slate-200/80 hover:border-blue-200 text-slate-700 hover:text-[#2563EB]'
                }`}
              >
                <div className="relative">
                  <Package className="w-5 h-5" />
                  {orderUnreadCount > 0 && (
                    <span className="absolute -top-2 -right-2.5 flex items-center justify-center">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
                      <span className="relative min-w-[19px] h-[19px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm ring-2 ring-white tabular-nums">
                        {orderUnreadCount > 9 ? '9+' : orderUnreadCount}
                      </span>
                    </span>
                  )}
                </div>
                <span className="hidden lg:inline text-sm font-bold">Đơn hàng của tôi</span>
              </Link>
            )}

            {/* Cart Button */}
            <Link
              to="/cart"
              className="relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200/80 hover:border-blue-200 text-slate-700 hover:text-[#2563EB] transition-all whitespace-nowrap shrink-0"
              aria-label="Giỏ hàng"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 min-w-[20px] h-5 px-1 rounded-full bg-gradient-to-r from-[#EF4444] to-[#F97316] text-white text-[11px] font-extrabold flex items-center justify-center shadow-sm ring-2 ring-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </div>
              <span className="hidden lg:inline text-sm font-bold">Giỏ hàng</span>
            </Link>

            {/* Account Dropdown / Login */}
            {isAuthenticated ? (
              <div ref={accountRef} className="relative shrink-0">
                <button
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-white border border-slate-200/90 hover:border-blue-300 hover:bg-blue-50/50 transition-all shadow-xs whitespace-nowrap"
                >
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#2563EB] to-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="hidden lg:block text-left max-w-[120px]">
                    <p className="text-xs font-bold text-slate-800 truncate">{user?.fullName}</p>
                    <p className="text-[10px] font-medium text-slate-500">
                      {isAdmin
                        ? roleLabel
                        : !user?.membershipTier || user.membershipTier === 'MEMBER'
                        ? 'Thành viên'
                        : `Hạng ${user.membershipTierName}`}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 hidden lg:block transition-transform ${
                      accountOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 mt-2.5 w-60 bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-50 animate-fade-in-up">
                    <div className="px-4 py-3 border-b border-slate-100">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {user?.fullName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    </div>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-bold text-[#2563EB] hover:bg-blue-50 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        Trang quản trị Admin
                      </Link>
                    )}

                    <Link
                      to="/profile"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      Thông tin tài khoản
                    </Link>

                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Đăng xuất
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 hover:brightness-105 text-white text-sm font-bold shadow-sm shadow-blue-500/25 transition-all whitespace-nowrap shrink-0"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">Đăng nhập</span>
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Mở menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Tier 2: Clean Single-Line Navigation Bar (Never wraps!) */}
      <div className="hidden md:block border-t border-slate-100 bg-white/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="h-11 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
            {/* Primary Store Categories */}
            <div className="flex items-center gap-1 shrink-0">
              <Link
                to="/"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  location.pathname === '/'
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                Trang chủ
              </Link>

              <Link
                to="/products?category=PHONE"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  isPhonesActive
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Điện thoại
              </Link>

              <Link
                to="/products?category=ACCESSORY"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  isAccessoriesActive
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <PlugZap className="w-3.5 h-3.5" />
                Phụ kiện
              </Link>

              <Link
                to="/brands"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  location.pathname === '/brands'
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                Thương hiệu
              </Link>

              <Link
                to="/products?flashSale=true"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-extrabold whitespace-nowrap transition-all ${
                  isFlashSaleActive
                    ? 'bg-gradient-to-r from-[#EF4444] to-[#F97316] text-white shadow-xs'
                    : 'text-[#EF4444] hover:bg-red-50'
                }`}
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                Flash Sale
              </Link>
            </div>

            {/* Right Smart Tools */}
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                to={compareUrl}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  location.pathname === '/compare'
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                So sánh Pro
                {compareCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-extrabold leading-none">
                    {compareCount}
                  </span>
                )}
              </Link>

              <Link
                to="/trade-in"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  location.pathname === '/trade-in'
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <Repeat2 className="w-3.5 h-3.5" />
                Thu cũ đổi mới
              </Link>

              <Link
                to="/warranty"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${
                  location.pathname === '/warranty'
                    ? 'text-[#2563EB] bg-blue-50'
                    : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-100/80'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Tra cứu bảo hành
              </Link>
            </div>
          </nav>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white/95 backdrop-blur-xl border-t border-slate-100 px-4 pt-3 pb-5 space-y-3 shadow-xl animate-fade-in-up">
          <form onSubmit={handleSearchSubmit} className="relative sm:hidden">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm điện thoại, phụ kiện..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-100 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-[#2563EB]"
            />
          </form>

          <div className="grid grid-cols-2 gap-1.5">
            <Link
              to="/"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <Home className="w-4 h-4" />
              Trang chủ
            </Link>
            <Link
              to="/products?category=PHONE"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <Smartphone className="w-4 h-4" />
              Điện thoại
            </Link>
            <Link
              to="/products?category=ACCESSORY"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <PlugZap className="w-4 h-4" />
              Phụ kiện
            </Link>
            <Link
              to="/brands"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <Award className="w-4 h-4" />
              Thương hiệu
            </Link>
            <Link
              to="/products?flashSale=true"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#EF4444] hover:bg-red-50 flex items-center gap-2"
            >
              <Zap className="w-4 h-4 fill-[#EF4444]" />
              Flash Sale
            </Link>
            <Link
              to={compareUrl}
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <Scale className="w-4 h-4" />
              So sánh ({compareCount})
            </Link>
            <Link
              to="/trade-in"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <Repeat2 className="w-4 h-4" />
              Thu cũ đổi mới
            </Link>
            <Link
              to="/warranty"
              className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Tra cứu Bảo hành
            </Link>
            {!isAdmin && (
              <Link
                to="/orders"
                onClick={markOrderNotificationsRead}
                className="col-span-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Đơn hàng của tôi
                </span>
                {orderUnreadCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-extrabold flex items-center justify-center tabular-nums">
                    {orderUnreadCount > 9 ? '9+' : orderUnreadCount}
                  </span>
                )}
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                className="col-span-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#2563EB] bg-blue-50 flex items-center gap-2"
              >
                <LayoutDashboard className="w-4 h-4" />
                Trang quản trị Admin
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
