import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  Calendar,
  Copy,
  Smartphone,
  Loader2,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ProductImage from '../components/ProductImage';
import { formatDateTime, getApiErrorMessage } from '../utils/format';

export default function WarrantyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const initialImei = searchParams.get('imei') || '';
  const [imeiInput, setImeiInput] = useState(initialImei);
  const [result, setResult] = useState(null);
  const [myWarranties, setMyWarranties] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const performLookup = async (code) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await axiosClient.get('/warranty/lookup', { params: { imei: trimmed } });
      setResult(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không tìm thấy thông tin bảo hành cho IMEI này'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialImei) {
      performLookup(initialImei);
    }
  }, [initialImei]);

  useEffect(() => {
    if (!isAuthenticated) return;
    axiosClient
      .get('/warranty/my')
      .then((res) => setMyWarranties(res.data || []))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = imeiInput.trim();
    if (!trimmed) return;
    setSearchParams({ imei: trimmed });
    performLookup(trimmed);
  };

  const copyImei = (imei) => {
    navigator.clipboard?.writeText(imei);
    toast.success(`Đã sao chép IMEI ${imei}`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fade-in-up">
      {/* Hero Lookup Card */}
      <div className="bg-gradient-to-br from-[#2563EB] via-blue-600 to-indigo-700 rounded-3xl p-7 sm:p-10 text-white shadow-xl space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-extrabold">
          <ShieldCheck className="w-4 h-4 text-emerald-300" />
          BẢO HÀNH ĐIỆN TỬ CHÍNH HÃNG 12 THÁNG
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">
          Tra cứu Bảo hành điện tử theo IMEI
        </h1>
        <p className="text-sm text-blue-100 max-w-xl">
          Nhập số IMEI 15 chữ số in trên hóa đơn PDF hoặc vỏ hộp để kiểm tra ngày kích hoạt và thời hạn bảo hành chính hãng tại PhoneHub.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={imeiInput}
              onChange={(e) => setImeiInput(e.target.value)}
              placeholder="Nhập số IMEI 15 chữ số (VD: 35...)"
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-bold outline-none shadow-md"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-110 text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Tra cứu ngay
          </button>
        </form>
      </div>

      {/* Lookup Error */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex items-center gap-3 text-sm text-rose-700 font-bold">
          <XCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Lookup Result */}
      {result && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6 animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-100 p-2 shrink-0 overflow-hidden">
                <ProductImage src={result.productThumbnail} alt={result.productName} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase">Thiết bị chính hãng</p>
                <h2 className="text-xl font-extrabold text-slate-900">{result.productName}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {result.color} • {result.storage} • Đơn hàng #{result.orderCode}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold ${
                result.status === 'ACTIVE'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {result.status === 'ACTIVE' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <XCircle className="w-4 h-4" />
              )}
              {result.status === 'ACTIVE'
                ? `Còn bảo hành (${result.remainingDays} ngày)`
                : 'Đã hết hạn bảo hành'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="text-xs font-bold text-slate-400">Số IMEI</p>
              <div className="flex items-center gap-2">
                <p className="font-mono text-base font-extrabold text-[#2563EB]">{result.imei}</p>
                <button
                  type="button"
                  onClick={() => copyImei(result.imei)}
                  className="p-1 rounded-lg hover:bg-blue-100 text-slate-400 hover:text-[#2563EB]"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="text-xs font-bold text-slate-400">Chủ sở hữu</p>
              <p className="font-bold text-slate-900">
                {result.customerName} ({result.customerPhone})
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="text-xs font-bold text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Ngày kích hoạt
              </p>
              <p className="font-bold text-slate-800">{formatDateTime(result.activatedAt)}</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="text-xs font-bold text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Hạn bảo hành (12 tháng)
              </p>
              <p className="font-bold text-emerald-700">{formatDateTime(result.expiresAt)}</p>
            </div>
          </div>

          {/* Remaining days progress bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-slate-500">
              <span>Thời hạn bảo hành còn lại</span>
              <span>{result.remainingDays} / 365 ngày</span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#2563EB] to-emerald-500 rounded-full"
                style={{ width: `${Math.min(100, Math.round((result.remainingDays / 365) * 100))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* User's own activated devices */}
      {isAuthenticated && myWarranties.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#2563EB]" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Thiết bị đã kích hoạt bảo hành của tôi ({myWarranties.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {myWarranties.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setImeiInput(w.imei);
                  setSearchParams({ imei: w.imei });
                  setResult(w);
                  setError('');
                }}
                className="p-4 rounded-2xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 text-left transition-all flex items-center gap-3.5"
              >
                <div className="w-12 h-12 rounded-xl bg-slate-50 p-1 shrink-0 overflow-hidden">
                  <ProductImage src={w.productThumbnail} alt={w.productName} iconClassName="w-5 h-5 text-slate-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 truncate">{w.productName}</p>
                  <p className="text-xs font-mono font-bold text-[#2563EB] mt-0.5">{w.imei}</p>
                  <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                    Còn {w.remainingDays} ngày bảo hành
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
