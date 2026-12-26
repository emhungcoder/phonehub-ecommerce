import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Store, Clock, X, Loader2, CheckCircle2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../utils/format';

export default function BranchClickCollect({ productId, productName, selectedColor, selectedStorage }) {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [stocks, setStocks] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    axiosClient
      .get(`/products/${productId}/branch-stocks`)
      .then((res) => {
        if (mounted) setStocks(res.data || []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [productId]);

  const openReserveModal = (branch) => {
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập để đặt giữ hàng 24h tại chi nhánh');
      navigate('/login');
      return;
    }
    setCustomerName(user?.fullName || '');
    setCustomerPhone(user?.phone || '');
    setSelectedBranch(branch);
  };

  const handleReserve = async (e) => {
    e.preventDefault();
    if (!selectedBranch) return;
    setSubmitting(true);
    try {
      const res = await axiosClient.post('/reservations', {
        branchId: selectedBranch.branchId,
        productId,
        color: selectedColor,
        storage: selectedStorage,
        quantity: 1,
        customerName,
        customerPhone,
      });
      toast.success(
        `Đã giữ máy 24h tại ${selectedBranch.branchName}! Mã phiếu: ${res.data.reservationCode}`
      );
      setStocks((prev) =>
        prev.map((s) =>
          s.branchId === selectedBranch.branchId
            ? { ...s, quantity: Math.max(0, s.quantity - 1) }
            : s
        )
      );
      setSelectedBranch(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (stocks.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Tồn kho theo chi nhánh & Giữ hàng 24h (Click & Collect)
            </h2>
            <p className="text-xs text-slate-500">
              Đặt giữ máy miễn phí trong 24 giờ — hệ thống tự hoàn kho nếu quá hạn
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {stocks.map((b) => (
          <div
            key={b.branchId}
            className="p-4 rounded-2xl border border-slate-200/80 hover:border-blue-200 bg-slate-50/50 flex flex-col justify-between gap-3 transition-all"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-slate-900">{b.branchName}</p>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                    b.quantity > 0
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {b.quantity > 0 ? `Còn ${b.quantity} máy` : 'Hết hàng'}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{b.address}</span>
              </p>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" /> {b.openHours} • {b.phone}
              </p>
            </div>

            <button
              type="button"
              disabled={b.quantity <= 0}
              onClick={() => openReserveModal(b)}
              className="w-full py-2 rounded-xl bg-white hover:bg-[#2563EB] text-[#2563EB] hover:text-white border border-blue-200 disabled:opacity-40 text-xs font-extrabold transition-all"
            >
              Đặt giữ hàng 24h tại đây
            </button>
          </div>
        ))}
      </div>

      {/* Reservation Modal */}
      {selectedBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Đặt giữ máy 24h (Click & Collect)
              </h3>
              <button
                type="button"
                onClick={() => setSelectedBranch(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100 text-xs space-y-1">
              <p className="font-extrabold text-slate-900">
                {productName} ({selectedColor} • {selectedStorage})
              </p>
              <p className="text-slate-600">Chi nhánh: {selectedBranch.branchName}</p>
              <p className="text-slate-500">{selectedBranch.address}</p>
            </div>

            <form onSubmit={handleReserve} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Họ tên người nhận *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Số điện thoại *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Xác nhận giữ hàng 24h
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
