import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Phone,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  Save,
  Package,
  Shield,
  Loader2,
  Award,
  Store,
  BellRing,
  Trash2,
  XCircle,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatVND, getApiErrorMessage } from '../utils/format';

export default function ProfilePage() {
  const { user, isAdmin, roleLabel, updateLocalUser } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPwd, setShowPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const [reservations, setReservations] = useState([]);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    axiosClient
      .get('/reservations/my')
      .then((res) => setReservations(res.data || []))
      .catch(() => {});
    axiosClient
      .get('/price-alerts/my')
      .then((res) => setAlerts(res.data || []))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await axiosClient.put('/users/me', profileForm);
      updateLocalUser(res.data);
      toast.success('Cập nhật thông tin cá nhân thành công');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error('Xác nhận mật khẩu mới không khớp');
      return;
    }
    setSavingPwd(true);
    try {
      await axiosClient.put('/users/me/password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Đổi mật khẩu thành công');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleCancelReservation = async (id) => {
    try {
      const res = await axiosClient.patch(`/reservations/${id}/cancel`);
      setReservations((prev) => prev.map((r) => (r.id === id ? res.data : r)));
      toast.success('Đã hủy phiếu giữ hàng và hoàn tồn kho chi nhánh');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeleteAlert = async (id) => {
    try {
      await axiosClient.delete(`/price-alerts/${id}`);
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      toast.info('Đã xóa đăng ký cảnh báo giá');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const spent = Number(user?.totalSpent || 0);
  const nextGoal =
    spent < 5_000_000 ? 5_000_000 : spent < 15_000_000 ? 15_000_000 : 50_000_000;
  const nextTierName =
    spent < 5_000_000 ? 'Bạc' : spent < 15_000_000 ? 'Vàng' : 'Kim Cương';
  const tierProgress = Math.min(100, Math.round((spent / nextGoal) * 100));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7 animate-fade-in-up">
      {/* Header Profile & Loyalty Membership Card */}
      <div className="bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-indigo-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-2xl font-extrabold">
              {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold">{user?.fullName}</h1>
              <p className="text-sm text-blue-100">{user?.email}</p>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-extrabold">
                  <Award className="w-3.5 h-3.5" />
                  {!user?.membershipTier || user.membershipTier === 'MEMBER'
                    ? 'Thành viên mới'
                    : `Thành viên hạng ${user.membershipTierName}`}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
                  <Shield className="w-3 h-3" />
                  {isAdmin ? roleLabel : 'Khách hàng'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#2563EB] font-bold text-sm shadow-sm hover:bg-blue-50 transition-colors"
            >
              <Package className="w-4 h-4" />
              Đơn hàng của tôi
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-sm shadow-sm transition-colors"
              >
                Trang Quản trị
              </Link>
            )}
          </div>
        </div>

        {/* Loyalty Stats Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/15">
          <div className="bg-white/10 rounded-2xl p-3.5">
            <p className="text-[11px] font-semibold text-blue-100">Điểm tích lũy khả dụng</p>
            <p className="text-xl font-extrabold text-amber-300 mt-0.5">
              {user?.loyaltyPoints || 0} điểm
            </p>
            <p className="text-[10px] text-blue-100">
              Quy đổi {formatVND((user?.loyaltyPoints || 0) * 1000)}
            </p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5">
            <p className="text-[11px] font-semibold text-blue-100">Tổng chi tiêu tích lũy</p>
            <p className="text-xl font-extrabold text-white mt-0.5">{formatVND(spent)}</p>
            <p className="text-[10px] text-blue-100">
              {spent >= 50_000_000
                ? 'Đã đạt hạng cao nhất Kim Cương!'
                : `Còn ${formatVND(nextGoal - spent)} để lên hạng ${nextTierName}`}
            </p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 flex flex-col justify-center gap-2">
            <div className="flex justify-between text-[11px] font-bold">
              <span>Tiến độ thăng hạng</span>
              <span>{tierProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-300 to-emerald-300 rounded-full"
                style={{ width: `${tierProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Click & Collect Reservations + Price Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 24h Reservations */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Store className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Phiếu giữ hàng 24h ({reservations.length})
            </h2>
          </div>
          {reservations.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Chưa có phiếu đặt giữ hàng tại chi nhánh nào.
            </p>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {reservations.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5 text-xs">
                    <p className="font-extrabold text-[#2563EB]">{r.reservationCode}</p>
                    <p className="font-bold text-slate-900">
                      {r.productName} ({r.color} • {r.storage})
                    </p>
                    <p className="text-slate-500">{r.branchName}</p>
                    <p className="text-[11px] text-slate-400">
                      Hết hạn: {formatDateTime(r.expiresAt)} •{' '}
                      <strong className="text-slate-700">{r.status}</strong>
                    </p>
                  </div>
                  {r.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => handleCancelReservation(r.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      title="Hủy giữ hàng"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Price Drop Alerts */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <BellRing className="w-5 h-5 text-[#F97316]" />
            <h2 className="text-base font-extrabold text-slate-900">
              Cảnh báo giảm giá của tôi ({alerts.length})
            </h2>
          </div>
          {alerts.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Chưa đăng ký theo dõi giá sản phẩm nào.
            </p>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5 text-xs">
                    <Link
                      to={`/products/${a.productId}`}
                      className="font-extrabold text-slate-900 hover:text-[#2563EB]"
                    >
                      {a.productName}
                    </Link>
                    <p className="text-slate-600">
                      Báo khi ≤ <strong className="text-[#EF4444]">{formatVND(a.targetPrice)}</strong>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {a.notified ? 'Đã gửi thông báo email' : 'Đang theo dõi giá'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAlert(a.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Xóa cảnh báo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Profile Info & Change Password */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4"
        >
          <h2 className="text-lg font-extrabold text-slate-900 pb-3 border-b border-slate-100">
            Thông tin cá nhân
          </h2>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Họ và tên</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={profileForm.fullName}
                onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Số điện thoại</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Địa chỉ giao hàng mặc định</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <textarea
                rows={3}
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none resize-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow-sm disabled:opacity-60"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Lưu thay đổi
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-lg font-extrabold text-slate-900">Đổi mật khẩu</h2>
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="text-xs font-semibold text-slate-500 hover:text-[#2563EB] flex items-center gap-1"
            >
              {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPwd ? 'Ẩn' : 'Hiện'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Mật khẩu hiện tại</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Mật khẩu mới</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Xác nhận mật khẩu mới</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2563EB] text-sm outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPwd}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm disabled:opacity-60"
          >
            {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
            Cập nhật mật khẩu
          </button>
        </form>
      </div>
    </div>
  );
}
