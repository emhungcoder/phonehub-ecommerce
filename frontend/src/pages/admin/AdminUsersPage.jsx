import { useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  X,
  Loader2,
  Lock,
  Unlock,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import { formatDateTime, formatVND, getApiErrorMessage } from '../../utils/format';

const ROLE_OPTIONS = [
  { value: 'ROLE_USER', label: 'Khách hàng' },
  { value: 'ROLE_STAFF', label: 'Staff (Nhân viên)' },
  { value: 'ROLE_SUPER_ADMIN', label: 'Super Admin' },
];

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: 'ROLE_STAFF',
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/users', {
        params: {
          role: roleFilter === 'ALL' ? undefined : roleFilter,
          keyword: keyword.trim() || undefined,
        },
      });
      setUsers(res.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axiosClient.post('/admin/users/staff', form);
      toast.success(`Đã tạo tài khoản ${form.email}`);
      setModalOpen(false);
      setForm({ fullName: '', email: '', password: '', phone: '', role: 'ROLE_STAFF' });
      fetchUsers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (target, nextRole) => {
    setBusyId(target.id);
    try {
      const res = await axiosClient.patch(`/admin/users/${target.id}/role`, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.data : u)));
      toast.success(`Đã đổi vai trò của ${target.email}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (target) => {
    const actionText = target.enabled ? 'khóa' : 'mở khóa';
    if (!window.confirm(`Xác nhận ${actionText} tài khoản "${target.email}"?`)) return;
    setBusyId(target.id);
    try {
      const res = await axiosClient.patch(`/admin/users/${target.id}/toggle-enabled`);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.data : u)));
      toast.success(`Đã ${actionText} tài khoản ${target.email}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Nhân sự &amp; Tài khoản
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tạo tài khoản nhân viên Staff, phân quyền truy cập và quản lý trạng thái tài khoản khách hàng.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
        >
          <UserPlus className="w-3.5 h-3.5" />
          + Tạo nhân viên (Staff)
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'ROLE_SUPER_ADMIN', label: 'Super Admin' },
              { id: 'ROLE_STAFF', label: 'Staff' },
              { id: 'ROLE_USER', label: 'Khách hàng' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRoleFilter(t.id)}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  roleFilter === t.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchUsers();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm tên, email, SĐT..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none w-56"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              Tìm
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Tài khoản</th>
                <th className="px-3 py-2.5">Vai trò</th>
                <th className="px-3 py-2.5">Hạng &amp; Điểm</th>
                <th className="px-3 py-2.5 text-right">Đơn / Chi tiêu</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={6} rows={5} />
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Không có tài khoản nào
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.email?.toLowerCase() === currentUser?.email?.toLowerCase();
                  const normalizedRole = u.role === 'ROLE_ADMIN' ? 'ROLE_SUPER_ADMIN' : u.role;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {u.fullName}{' '}
                          {isSelf && (
                            <span className="text-[10px] font-medium text-slate-400">(Bạn)</span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {u.email} {u.phone ? `• ${u.phone}` : ''}
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          Tạo lúc {formatDateTime(u.createdAt)}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <select
                          disabled={isSelf || busyId === u.id}
                          value={normalizedRole}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          className={`px-2.5 py-1 rounded-md border text-xs font-medium outline-none disabled:opacity-60 ${
                            normalizedRole === 'ROLE_SUPER_ADMIN'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : normalizedRole === 'ROLE_STAFF'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-white text-slate-900"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <span className="font-medium text-slate-800">
                          {!u.membershipTier || u.membershipTier === 'MEMBER'
                            ? 'Thành viên'
                            : `Hạng ${u.membershipTierName}`}
                        </span>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {u.loyaltyPoints} điểm
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right text-xs tabular-nums">
                        <p className="font-semibold text-slate-900">{formatVND(u.totalSpent)}</p>
                        <p className="text-[11px] text-slate-400">{u.orderCount} đơn hàng</p>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${
                            u.enabled
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {u.enabled ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSelf || busyId === u.id}
                          onClick={() => handleToggleEnabled(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-xs font-medium text-slate-700"
                        >
                          {u.enabled ? (
                            <>
                              <Lock className="w-3.5 h-3.5 text-red-500" /> Khóa
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5 text-emerald-600" /> Mở khóa
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Tạo tài khoản nhân viên mới</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateStaff} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="VD: Phạm Minh Quân"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Email đăng nhập *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="quan.staff@phonehub.vn"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Mật khẩu *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0909..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Vai trò *</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-slate-900 outline-none"
                >
                  <option value="ROLE_STAFF">Staff (Đơn hàng, Tồn kho, Chat, Giữ hàng)</option>
                  <option value="ROLE_SUPER_ADMIN">Super Admin (Toàn quyền hệ thống)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Tạo tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
