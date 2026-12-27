import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Smartphone, Loader2, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/format';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setUnverifiedEmail(null);
    try {
      const data = await login(email, password);
      toast.success(`Chào mừng ${data.user.fullName} quay trở lại!`);
      const isPortalUser = ['ROLE_SUPER_ADMIN', 'ROLE_ADMIN', 'ROLE_STAFF'].includes(data.user.role);
      if (isPortalUser && from === '/') {
        navigate('/admin', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      if (err?.response?.data?.requiresVerification) {
        setUnverifiedEmail(err.response.data.email || email.trim().toLowerCase());
      }
      toast.error(getApiErrorMessage(err, 'Email hoặc mật khẩu không chính xác'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/80 shadow-card p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563EB] to-blue-700 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/25">
            <Smartphone className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Đăng nhập PhoneHub</h1>
          <p className="text-sm text-slate-500">
            Đăng nhập để đặt hàng nhanh chóng và theo dõi ưu đãi độc quyền
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700">Mật khẩu</label>
              <Link
                to="/forgot-password"
                className="text-xs font-bold text-[#2563EB] hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {unverifiedEmail && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span>
                Email <strong>{unverifiedEmail}</strong> chưa được xác thực OTP.
              </span>
              <button
                type="button"
                onClick={() =>
                  navigate('/verify-email', { state: { email: unverifiedEmail } })
                }
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold whitespace-nowrap shrink-0"
              >
                Xác thực Gmail →
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-extrabold text-sm shadow-md shadow-blue-500/25 transition-all"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Đăng nhập
          </button>
        </form>

        {/* Demo Account Quick Fill */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider text-center">
            Tài khoản trải nghiệm nhanh
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('user@phonehub.vn', 'User@123')}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-xs font-bold text-slate-700 hover:text-[#2563EB] transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Khách hàng
            </button>
            <button
              type="button"
              onClick={() => fillDemo('staff@phonehub.vn', 'Staff@123')}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-200 text-xs font-bold text-slate-700 hover:text-amber-700 transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              Staff
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin@phonehub.vn', 'Admin@123')}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-900 border border-slate-200 hover:border-slate-900 text-xs font-bold text-slate-700 hover:text-white transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              Super Admin
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-slate-500">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-bold text-[#2563EB] hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
