import { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { TrendingDown, BellRing, Loader2, CheckCircle2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatVND, getApiErrorMessage } from '../../utils/format';

export default function PriceHistoryAndAlert({ productId, currentPrice }) {
  const { user } = useAuth();
  const toast = useToast();

  const [history, setHistory] = useState([]);
  const [email, setEmail] = useState(user?.email || '');
  const [targetPrice, setTargetPrice] = useState(
    Math.max(1000000, Math.round((Number(currentPrice || 0) * 0.92) / 100000) * 100000)
  );
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
  }, [user?.email]);

  useEffect(() => {
    let mounted = true;
    axiosClient
      .get(`/products/${productId}/price-history`)
      .then((res) => {
        if (!mounted) return;
        const formatted = (res.data || []).map((pt) => {
          const d = new Date(pt.date);
          return {
            label: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
            price: Number(pt.price),
            millions: Number((Number(pt.price) / 1_000_000).toFixed(2)),
          };
        });
        setHistory(formatted);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [productId]);

  const handleRegisterAlert = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await axiosClient.post(`/products/${productId}/price-alerts`, {
        email: email.trim(),
        targetPrice: Number(targetPrice),
      });
      setRegistered(true);
      toast.success('Đã đăng ký cảnh báo giảm giá! Hệ thống sẽ tự động gửi email khi giá đạt mục tiêu.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center">
          <TrendingDown className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            Biểu đồ lịch sử giá 30 ngày & Cảnh báo giảm giá
          </h2>
          <p className="text-xs text-slate-500">
            Theo dõi biến động giá minh bạch & nhận email tự động ngay khi Admin giảm giá
          </p>
        </div>
      </div>

      {/* 30-day Price Chart */}
      {history.length > 0 && (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                domain={['auto', 'auto']}
                tickFormatter={(v) => `${v}tr`}
              />
              <Tooltip
                formatter={(_, __, item) => [formatVND(item.payload.price), 'Giá bán']}
                labelFormatter={(l) => `Ngày ${l}`}
              />
              <Area
                type="monotone"
                dataKey="millions"
                stroke="#2563EB"
                strokeWidth={2.5}
                fill="url(#priceFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Price Drop Alert Form */}
      <form
        onSubmit={handleRegisterAlert}
        className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-3"
      >
        <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
          <BellRing className="w-4 h-4 text-[#F97316]" />
          Báo tôi qua Email khi giá giảm dưới:
        </p>

        {registered ? (
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Đã kích hoạt cảnh báo gửi về <strong>{email}</strong> khi giá ≤{' '}
              <strong>{formatVND(targetPrice)}</strong>!
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="number"
              required
              min={100000}
              step={100000}
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="Mức giá mong muốn (VNĐ)"
              className="sm:col-span-4 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold outline-none focus:border-[#2563EB]"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email nhận thông báo"
              className="sm:col-span-5 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm outline-none focus:border-[#2563EB]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="sm:col-span-3 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-3.5 h-3.5" />}
              Đăng ký
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
