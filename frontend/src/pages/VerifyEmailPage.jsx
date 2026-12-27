import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  ShieldCheck,
  Loader2,
  RefreshCw,
  ArrowLeft,
  KeyRound,
  Sparkles,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/format';

export default function VerifyEmailPage() {
  const { completeSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState(location.state?.devOtp || null);
  const [cooldown, setCooldown] = useState(location.state?.email ? 60 : 0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();
    if (!cleanEmail) {
      toast.error('Vui lòng nhập email đã đăng ký');
      return;
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      toast.error('Mã OTP gồm đúng 6 chữ số');
      return;
    }
    setSubmitting(true);
    try {
      const res = await axiosClient.post('/auth/verify-email', {
        email: cleanEmail,
        otp: cleanOtp,
      });
      if (res.data?.token) {
        completeSession(res.data);
      }
      toast.success(res.data?.message || 'Xác thực Gmail thành công!');
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Mã OTP không chính xác'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error('Vui lòng nhập email trước khi gửi lại mã');
      return;
    }
    setResending(true);
    try {
      const res = await axiosClient.post('/auth/resend-verification', {
        email: cleanEmail,
      });
      setCooldown(Number(res.data?.cooldownSeconds || 60));
      setDevOtp(res.data?.devOtp || null);
      toast.success(res.data?.message || 'Đã gửi lại mã OTP xác thực');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể gửi lại mã OTP'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/80 shadow-card p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2563EB] to-indigo-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/25">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Xác thực Gmail</h1>
          <p className="text-sm text-slate-500">
            Nhập mã OTP 6 chữ số đã được gửi tới hộp thư Gmail của bạn (hiệu lực 10 phút)
          </p>
        </div>

        {devOtp && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 text-amber-900">
              <p className="font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                Chế độ Dev (SMTP đang tắt)
              </p>
              <p>
                Mã OTP test: <strong className="font-mono text-sm tracking-widest">{devOtp}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOtp(devOtp)}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0"
            >
              Điền nhanh
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Email đăng ký</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@gmail.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Mã OTP (6 chữ số)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 text-center font-mono text-lg font-extrabold tracking-[0.45em] outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || otp.length !== 6}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-extrabold text-sm shadow-md shadow-blue-500/25 transition-all"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Xác nhận &amp; Đăng nhập
          </button>
        </form>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
          <Link
            to="/login"
            className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Về đăng nhập
          </Link>
          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={handleResend}
            className="inline-flex items-center gap-1.5 font-bold text-[#2563EB] hover:underline disabled:text-slate-400 disabled:no-underline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
            {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã OTP'}
          </button>
        </div>
      </div>
    </div>
  );
}
