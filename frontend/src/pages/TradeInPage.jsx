import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Repeat2,
  ArrowRight,
  CheckCircle2,
  BatteryCharging,
  Sparkles,
  Smartphone,
  Phone,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ProductImage from '../components/ProductImage';
import { formatDateTime, formatVND, getApiErrorMessage } from '../utils/format';

const BATTERY_OPTIONS = [
  { value: 'ABOVE_90', label: 'Pin ≥ 90% (Tốt)' },
  { value: 'FROM_80_TO_89', label: 'Pin 80% – 89% (Khá)' },
  { value: 'BELOW_80', label: 'Pin < 80% (Cần thay)' },
];

const APPEARANCE_OPTIONS = [
  { value: 'LIKE_NEW_99', label: 'Đẹp như mới 99% (không trầy xước)' },
  { value: 'LIGHT_SCRATCH', label: 'Trầy xước nhẹ viền / lưng' },
  { value: 'DENTED_OR_CRACKED', label: 'Cấn móp hoặc nứt kính' },
];

const STATUS_META = {
  PENDING: { label: 'Chờ tiếp nhận', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  INSPECTING: { label: 'Đang thẩm định', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  APPROVED: { label: 'Đã duyệt báo giá', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  COMPLETED: { label: 'Hoàn tất lên đời', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối', cls: 'bg-red-50 text-red-700 border-red-200' },
};

export default function TradeInPage() {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState([]);
  const [phones, setPhones] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const [deviceModel, setDeviceModel] = useState('');
  const [storage, setStorage] = useState('256GB');
  const [batteryHealth, setBatteryHealth] = useState('ABOVE_90');
  const [appearanceCondition, setAppearanceCondition] = useState('LIKE_NEW_99');
  const [targetProductId, setTargetProductId] = useState('');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerNote, setCustomerNote] = useState('');

  const [estimate, setEstimate] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCustomerPhone((prev) => prev || user?.phone || '');
  }, [user?.phone]);

  useEffect(() => {
    let active = true;
    Promise.all([
      axiosClient.get('/trade-ins/catalog'),
      axiosClient.get('/products', { params: { category: 'PHONE', size: 24, sortBy: 'popular' } }),
    ])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        const cat = catRes.data || [];
        const phoneList = prodRes.data?.content || [];
        setCatalog(cat);
        setPhones(phoneList);
        if (cat.length > 0) {
          setDeviceModel(cat[0].model);
          setStorage(cat[0].storages?.[0] || '256GB');
        }
        if (phoneList.length > 0) {
          setTargetProductId(String(phoneList[0].id));
        }
      })
      .catch((err) => toast.error(getApiErrorMessage(err)))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setMyRequests([]);
      return;
    }
    axiosClient
      .get('/trade-ins/my')
      .then((res) => setMyRequests(res.data || []))
      .catch(() => {});
  }, [isAuthenticated]);

  const selectedCatalogItem = useMemo(
    () => catalog.find((c) => c.model === deviceModel) || null,
    [catalog, deviceModel]
  );

  const selectedTargetPhone = useMemo(
    () => phones.find((p) => String(p.id) === String(targetProductId)) || null,
    [phones, targetProductId]
  );

  useEffect(() => {
    if (!deviceModel || !storage) return;
    let active = true;
    setEstimating(true);
    axiosClient
      .post('/trade-ins/estimate', {
        deviceModel,
        storage,
        batteryHealth,
        appearanceCondition,
        targetProductId: targetProductId ? Number(targetProductId) : null,
      })
      .then((res) => {
        if (active) setEstimate(res.data);
      })
      .catch(() => {
        if (active) setEstimate(null);
      })
      .finally(() => {
        if (active) setEstimating(false);
      });
    return () => {
      active = false;
    };
  }, [deviceModel, storage, batteryHealth, appearanceCondition, targetProductId]);

  const handleModelChange = (nextModel) => {
    setDeviceModel(nextModel);
    const found = catalog.find((c) => c.model === nextModel);
    if (found?.storages?.length) {
      setStorage(found.storages[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập để gửi yêu cầu thu cũ đổi mới');
      navigate('/login', { state: { from: { pathname: '/trade-in' } } });
      return;
    }
    if (!customerPhone.trim()) {
      toast.error('Vui lòng nhập số điện thoại liên hệ');
      return;
    }
    setSubmitting(true);
    try {
      const res = await axiosClient.post('/trade-ins', {
        deviceModel,
        storage,
        batteryHealth,
        appearanceCondition,
        targetProductId: targetProductId ? Number(targetProductId) : null,
        customerPhone: customerPhone.trim(),
        customerNote: customerNote.trim() || null,
      });
      setMyRequests((prev) => [res.data, ...prev]);
      setCustomerNote('');
      toast.success(`Đã gửi yêu cầu thu cũ #${res.data.requestCode}! Kỹ thuật viên sẽ sớm liên hệ.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-indigo-600 text-white p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xl">
        <div className="space-y-3 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold tracking-wider uppercase">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Trợ giá lên đời đến 3.000.000₫
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Thu cũ đổi mới — Định giá minh bạch
          </h1>
          <p className="text-sm text-blue-100 leading-relaxed">
            Chọn đời máy cũ, dung lượng, tình trạng pin và ngoại hình để nhận ước tính giá thu ngay lập tức. Gửi phiếu để đội ngũ kỹ thuật PhoneHub duyệt báo giá nhanh trong 15 phút.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-bold shrink-0">
          <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm">
            <p className="text-amber-300 text-lg font-extrabold">5 phút</p>
            <p className="text-blue-100">Định giá trực tuyến</p>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm">
            <p className="text-amber-300 text-lg font-extrabold">0% lãi</p>
            <p className="text-blue-100">Trả góp phần bù</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-sm text-slate-400">
          Đang tải danh mục định giá...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Left: Estimator Options */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">1. Thông tin máy cũ</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Dòng máy cũ *</label>
                  <select
                    value={deviceModel}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#2563EB] text-sm font-semibold outline-none"
                  >
                    {catalog.map((c) => (
                      <option key={c.model} value={c.model}>
                        {c.brand} — {c.model}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Dung lượng *</label>
                  <div className="flex flex-wrap gap-2">
                    {(selectedCatalogItem?.storages || ['128GB', '256GB']).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStorage(st)}
                        className={`px-4 py-2 rounded-xl border text-xs font-extrabold transition-all ${
                          storage === st
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <BatteryCharging className="w-4 h-4 text-emerald-600" />
                  Tình trạng pin
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {BATTERY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBatteryHealth(opt.value)}
                      className={`px-3.5 py-3 rounded-2xl border-2 text-xs font-bold text-left transition-all ${
                        batteryHealth === opt.value
                          ? 'border-[#2563EB] bg-blue-50/70 text-[#2563EB]'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Ngoại hình thiết bị</label>
                <div className="space-y-2">
                  {APPEARANCE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 cursor-pointer text-xs sm:text-sm font-semibold transition-all ${
                        appearanceCondition === opt.value
                          ? 'border-[#2563EB] bg-blue-50/60 text-slate-900'
                          : 'border-slate-200 hover:border-blue-200 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="appearance"
                        checked={appearanceCondition === opt.value}
                        onChange={() => setAppearanceCondition(opt.value)}
                        className="accent-[#2563EB]"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center">
                  <Repeat2 className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">2. Chọn máy muốn lên đời &amp; Liên hệ</h2>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Điện thoại muốn lên đời (nhận thêm trợ giá)
                </label>
                <select
                  value={targetProductId}
                  onChange={(e) => setTargetProductId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#2563EB] text-sm font-semibold outline-none"
                >
                  <option value="">Chỉ bán lại máy cũ (không trợ giá lên đời)</option>
                  {phones.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatVND(p.price)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Số điện thoại liên hệ *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0912 345 678"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Ghi chú thêm (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="VD: Còn hộp, chưa từng sửa chữa..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Quote Card */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-slate-900">Báo giá ước tính</h2>
                {estimating && <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />}
              </div>

              {estimate ? (
                <>
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50/70 border border-blue-100 space-y-2.5 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Máy thu lại ({estimate.deviceModel} {estimate.storage})</span>
                      <span className="font-bold text-slate-900">{formatVND(estimate.estimatedValue)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Trợ giá lên đời PhoneHub</span>
                      <span>+{formatVND(estimate.upgradeBonus)}</span>
                    </div>
                    <div className="pt-2.5 border-t border-blue-200/70 flex items-baseline justify-between">
                      <span className="font-extrabold text-slate-900">Tổng giá trị thu cũ</span>
                      <span className="text-2xl font-extrabold text-[#2563EB]">
                        {formatVND(estimate.totalTradeInValue)}
                      </span>
                    </div>
                  </div>

                  {selectedTargetPhone && estimate.targetProductPrice != null && (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 p-1 shrink-0 overflow-hidden">
                          <ProductImage src={selectedTargetPhone.thumbnail} alt={selectedTargetPhone.name} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {selectedTargetPhone.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Giá bán: {formatVND(estimate.targetProductPrice)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-baseline justify-between pt-2 border-t border-slate-200">
                        <span className="text-xs font-bold text-slate-600">Số tiền bù dự kiến:</span>
                        <span className="text-xl font-extrabold text-[#EF4444]">
                          {formatVND(estimate.estimatedBalanceToPay)}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">Chọn thông tin máy cũ để xem ước tính giá thu.</p>
              )}

              <button
                type="submit"
                disabled={submitting || !estimate}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] hover:brightness-105 disabled:opacity-50 text-white font-extrabold text-sm shadow-lg shadow-orange-500/25 transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang gửi yêu cầu...
                  </>
                ) : (
                  <>
                    Gửi yêu cầu thu cũ đổi mới
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5 justify-center">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                Giá chính thức được xác nhận sau khi kiểm tra trực tiếp máy.
              </p>
            </div>
          </div>
        </form>
      )}

      {/* Customer's Trade-in Requests */}
      {isAuthenticated && myRequests.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Phiếu thu cũ đổi mới của bạn ({myRequests.length})
          </h2>
          <div className="divide-y divide-slate-100">
            {myRequests.map((r) => {
              const st = STATUS_META[r.status] || STATUS_META.PENDING;
              return (
                <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-[#2563EB]">#{r.requestCode}</span>
                      <span className={`px-2 py-0.5 rounded-full border font-bold text-[11px] ${st.cls}`}>
                        {st.label}
                      </span>
                      <span className="text-slate-400">{formatDateTime(r.createdAt)}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {r.deviceModel} ({r.storage})
                      {r.targetProductName ? ` → Lên đời ${r.targetProductName}` : ''}
                    </p>
                    {r.adminNote && (
                      <p className="text-slate-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Phản hồi: <strong>{r.adminNote}</strong>
                      </p>
                    )}
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-slate-400">
                      {r.finalQuotedValue != null ? 'Giá duyệt cuối' : 'Ước tính'}
                    </p>
                    <p className="text-base font-extrabold text-[#EF4444]">
                      {formatVND(r.finalQuotedValue != null ? r.finalQuotedValue : r.totalTradeInValue)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
