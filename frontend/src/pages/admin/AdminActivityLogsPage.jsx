import { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { TableRowSkeleton } from '../../components/Skeletons';
import { formatDateTime, getApiErrorMessage } from '../../utils/format';

const ACTION_LABELS = {
  CREATE_PRODUCT: { label: 'Thêm sản phẩm', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  UPDATE_PRODUCT: { label: 'Sửa sản phẩm', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  DELETE_PRODUCT: { label: 'Xóa sản phẩm', cls: 'bg-red-50 text-red-700 border-red-200' },
  BULK_PRODUCT_ACTION: { label: 'Hàng loạt SP', cls: 'bg-slate-100 text-slate-800 border-slate-300' },
  UPDATE_INVENTORY: { label: 'Cập nhật kho', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  UPDATE_ORDER_STATUS: { label: 'Cập nhật đơn', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  BULK_ORDER_STATUS: { label: 'Hàng loạt đơn', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  CLAIM_ORDER: { label: 'Nhận xử lý đơn', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RELEASE_ORDER: { label: 'Nhả đơn hàng', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  CONFIRM_REFUND: { label: 'Xác nhận hoàn tiền', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  MANAGE_TRADE_IN: { label: 'Thu cũ đổi mới', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  MANAGE_RMA: { label: 'Đổi trả / RMA', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  CREATE_BRAND: { label: 'Thêm hãng', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  UPDATE_BRAND: { label: 'Sửa hãng', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  DELETE_BRAND: { label: 'Xóa hãng', cls: 'bg-red-50 text-red-700 border-red-200' },
  MANAGE_VOUCHER: { label: 'Voucher', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CREATE_STAFF: { label: 'Tạo nhân viên', cls: 'bg-slate-900 text-white border-slate-900' },
  UPDATE_USER_ROLE: { label: 'Phân quyền', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  TOGGLE_USER_STATUS: { label: 'Khóa/Mở TK', cls: 'bg-red-50 text-red-700 border-red-200' },
  MANAGE_CANNED_RESPONSE: { label: 'Tin nhắn mẫu', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  SYSTEM_INIT: { label: 'Hệ thống', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export default function AdminActivityLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [actionFilter, setActionFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [keyword, setKeyword] = useState('');

  const fetchLogs = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/activity-logs', {
        params: {
          action: actionFilter || undefined,
          actorRole: roleFilter || undefined,
          keyword: keyword.trim() || undefined,
          page: targetPage,
          size: 20,
        },
      });
      setLogs(res.data.content || []);
      setTotalPages(res.data.totalPages || 0);
      setTotalElements(res.data.totalElements || 0);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(page);
  }, [page, actionFilter, roleFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Nhật ký hoạt động (Audit Log)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ghi vết tự động mọi thao tác của Super Admin và Nhân viên (Staff) trên đơn hàng, tồn kho và danh mục.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchLogs(page)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Filter Bar */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => {
                setPage(0);
                setRoleFilter(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white outline-none focus:border-slate-900"
            >
              <option value="">Tất cả vai trò</option>
              <option value="ROLE_SUPER_ADMIN">Super Admin</option>
              <option value="ROLE_STAFF">Staff (Nhân viên)</option>
            </select>

            <select
              value={actionFilter}
              onChange={(e) => {
                setPage(0);
                setActionFilter(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white outline-none focus:border-slate-900"
            >
              <option value="">Tất cả hành động</option>
              {Object.entries(ACTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(0);
              fetchLogs(0);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm nhân viên, mã đơn, sản phẩm..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 text-xs outline-none w-60"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              Lọc
            </button>
          </form>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Thời gian</th>
                <th className="px-3 py-2.5">Người thực hiện</th>
                <th className="px-3 py-2.5">Hành động</th>
                <th className="px-4 py-2.5">Nội dung &amp; Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowSkeleton cols={4} rows={6} />
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-slate-400 text-xs">
                    Chưa có bản ghi nhật ký nào phù hợp
                  </td>
                </tr>
              ) : (
                logs.map((entry) => {
                  const meta = ACTION_LABELS[entry.action] || {
                    label: entry.action,
                    cls: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const isStaffRole = entry.actorRole === 'ROLE_STAFF';
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/60 align-top">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900 text-xs">
                            {entry.actorName}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                              isStaffRole
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-slate-900 text-white border-slate-900'
                            }`}
                          >
                            {isStaffRole ? 'Staff' : 'Super Admin'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{entry.actorEmail}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-slate-900">{entry.summary}</p>
                        {entry.details && (
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                            {entry.details}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">Tổng {totalElements} bản ghi</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-medium text-slate-700 tabular-nums">
              Trang {page + 1} / {Math.max(1, totalPages)}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
