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
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { FALLBACK_PHONE_IMG, formatVND } from '../utils/format';

export default function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { cartCount } = useCart();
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
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
    }, 240);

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

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm">
      {/* Top micro promo strip */}
      <div className="bg-gradient-to-r from-[#2563EB] via-blue-600 to-indigo-600 text-white text-xs py-1.5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <p className="flex items-center gap-1.5 font-medium truncate">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Miễn phí giao hàng toàn quốc cho đơn từ 5.000.000₫ • Bảo hành chính hãng 12 tháng</span>
          </p>
          <div className="hidden md:flex items-center gap-4 text-blue-100">
            <span>Hotline: 1900 6868</span>
            <span>•</span>
            <span>Trả góp 0%</span>
          </div>
        </div>
      </div>

      {/* Main navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-3 sm:gap-5">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-blue-700 text-white flex items-center justify-center shadow-md shadow-blue-500/25 group-hover:scale-105 transition-transform">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="text-xl font-extrabold tracking-tight text-slate-900">
                Phone<span className="text-[#2563EB]">Hub</span>
              </span>
              <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Flagship Store
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            <Link
              to="/"
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                location.pathname === '/'
                  ? 'text-[#2563EB] bg-blue-50'
                  : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-50'
              }`}
            >
              Trang chủ
            </Link>
            <Link
              to="/products"
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                location.pathname === '/products' && !location.search.includes('flashSale=true')
                  ? 'text-[#2563EB] bg-blue-50'
                  : 'text-slate-600 hover:text-[#2563EB] hover:bg-slate-50'
              }`}
            >
              Điện thoại
            </Link>
            <Link
              to="/products?flashSale=true"
              className="px-3.5 py-2 rounded-lg text-sm font-semibold text-[#EF4444] hover:bg-red-50 transition-colors flex items-center gap-1"
            >
              <Zap className="w-4 h-4 fill-[#EF4444]" />
              Flash Sale
            </Link>
          </nav>

          {/* Smart Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-md hidden sm:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Tìm iPhone 16 Pro Max, S24 Ultra, Xiaomi..."
                className="w-full pl-10 pr-10 py-2.5 bg-slate-100/90 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-[#2563EB] rounded-xl text-sm text-slate-800 placeholder:text-slate-400 outline-none transition-all shadow-inner"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            {/* Suggestions Dropdown */}
            {showSuggestions && query.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
                {searching ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-3 animate-pulse">
                        <div className="w-11 h-11 rounded-lg bg-slate-200" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 bg-slate-200 rounded w-3/4" />
                          <div className="h-3 bg-slate-100 rounded w-1/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : suggestions.length > 0 ? (
                  <div>
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500">
                      Gợi ý sản phẩm
                    </div>
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {suggestions.map((item) => (
                        <Link
                          key={item.id}
                          to={`/products/${item.id}`}
                          onClick={() => setShowSuggestions(false)}
                          className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50/60 transition-colors"
                        >
                          <img
                            src={item.thumbnail || FALLBACK_PHONE_IMG}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PHONE_IMG;
                            }}
                            alt={item.name}
                            className="w-11 h-11 rounded-lg object-contain bg-slate-50 p-1 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-800 truncate">
                              {item.name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs font-bold text-[#EF4444]">
                                {formatVND(item.price)}
                              </span>
                              {item.originalPrice > item.price && (
                                <span className="text-[11px] text-slate-400 line-through">
                                  {formatVND(item.originalPrice)}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                    <button
                      onClick={handleSearchSubmit}
                      className="w-full py-2.5 text-center text-xs font-semibold text-[#2563EB] bg-blue-50/70 hover:bg-blue-50 transition-colors border-t border-slate-100"
                    >
                      Xem tất cả kết quả cho &ldquo;{query.trim()}&rdquo;
                    </button>
                  </div>
                ) : (
                  <div className="p-5 text-center text-sm text-slate-500">
                    Không tìm thấy điện thoại nào khớp với &ldquo;{query.trim()}&rdquo;
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Cart Button */}
            <Link
              to="/cart"
              className="relative flex items-center gap-2 px-3 py-2 rounded-xl text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] transition-colors"
              aria-label="Giỏ hàng"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 min-w-[20px] h-5 px-1 rounded-full bg-[#EF4444] text-white text-[11px] font-bold flex items-center justify-center shadow-sm">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </div>
              <span className="hidden xl:inline text-sm font-semibold">Giỏ hàng</span>
            </Link>

            {/* Account Button / Dropdown */}
            {isAuthenticated ? (
              <div ref={accountRef} className="relative">
                <button
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                    {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="hidden md:block text-left max-w-[110px]">
                    <p className="text-xs font-bold text-slate-800 truncate">{user?.fullName}</p>
                    <p className="text-[10px] text-slate-500">
                      {isAdmin ? 'Quản trị viên' : 'Thành viên'}
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400 hidden md:block" />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-sm font-bold text-slate-800 truncate">{user?.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    </div>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#2563EB] hover:bg-blue-50 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        Trang quản trị Admin
                      </Link>
                    )}

                    <Link
                      to="/profile"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      Thông tin tài khoản
                    </Link>
                    <Link
                      to="/orders"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Package className="w-4 h-4 text-slate-400" />
                      Đơn hàng của tôi
                    </Link>

                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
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
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold shadow-sm shadow-blue-500/20 transition-all"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">Tài khoản</span>
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Mở menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-slate-100 px-4 pt-3 pb-5 space-y-3 shadow-lg">
          <form onSubmit={handleSearchSubmit} className="relative sm:hidden">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm điện thoại..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </form>

          <div className="flex flex-col gap-1">
            <Link
              to="/"
              className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB]"
            >
              Trang chủ
            </Link>
            <Link
              to="/products"
              className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB]"
            >
              Tất cả điện thoại
            </Link>
            <Link
              to="/products?flashSale=true"
              className="px-3 py-2.5 rounded-xl text-sm font-semibold text-[#EF4444] hover:bg-red-50 flex items-center gap-1.5"
            >
              <Zap className="w-4 h-4 fill-[#EF4444]" />
              Flash Sale hôm nay
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="px-3 py-2.5 rounded-xl text-sm font-semibold text-[#2563EB] bg-blue-50"
              >
                Trang quản trị Admin
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
