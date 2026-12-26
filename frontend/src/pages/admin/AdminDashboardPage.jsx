import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  Smartphone,
  Users,
  ArrowRight,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import {
  FALLBACK_PHONE_IMG,
  ORDER_STATUS_MAP,
  formatDateTime,
  formatVND,
  getApiErrorMessage,
} from '../../utils/format';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    axiosClient
      .get('/admin/dashboard')
      .then((res) => {
        if (mounted) setStats(res.data);
      })
      .catch((err) => {
        if (mounted) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200" />
          ))}
        </div>
        <div className="h-72 bg-white rounded-2xl border border-slate-200" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-700 font-medium">
        {error || 'Không thể tải dữ liệu thống kê'}
      </div>
    );
  }

  const statCards = [
    {
      label: 'Tổng doanh thu',
      value: formatVND(stats.totalRevenue),
      icon: DollarSign,
      bg: 'bg-blue-50 text-[#2563EB]',
      sub: 'Không tính đơn đã hủy',
    },
    {
      label: 'Tổng đơn hàng',
      value: stats.totalOrders,
      icon: ShoppingBag,
      bg: 'bg-orange-50 text-[#F97316]',
      sub: `${stats.ordersByStatus?.PENDING || 0} đơn chờ xác nhận`,
    },
    {
      label: 'Tổng sản phẩm',
      value: stats.totalProducts,
      icon: Smartphone,
      bg: 'bg-emerald-50 text-emerald-600',
      sub: 'Đang hiển thị trên hệ thống',
    },
    {
      label: 'Khách hàng',
      value: stats.totalCustomers,
      icon: Users,
      bg: 'bg-violet-50 text-violet-600',
      sub: 'Tài khoản thành viên',
    },
  ];

  const totalOrdersForBar = Math.max(1, stats.totalOrders || 1);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Tổng quan kinh doanh</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi nhanh doanh thu, đơn hàng và tình trạng tồn kho cửa hàng
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            to="/admin/products"
            className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold shadow-sm"
          >
            + Quản lý sản phẩm
          </Link>
          <Link
            to="/admin/orders"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] text-slate-700 text-xs sm:text-sm font-bold"
          >
            Xem đơn hàng
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 mt-2">{card.value}</p>
                <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                  {card.sub}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.bg}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Orders */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">Đơn hàng gần đây</h2>
            <Link
              to="/admin/orders"
              className="text-xs font-bold text-[#2563EB] hover:underline flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Mã đơn</th>
                  <th className="px-5 py-3">Khách hàng</th>
                  <th className="px-5 py-3">Tổng tiền</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3">Ngày đặt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentOrders?.length ? (
                  stats.recentOrders.map((order) => {
                    const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.PENDING;
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-extrabold text-[#2563EB]">
                          {order.orderCode}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-slate-800">{order.shippingName}</p>
                          <p className="text-xs text-slate-400">{order.shippingPhone}</p>
                        </td>
                        <td className="px-5 py-3.5 font-extrabold text-slate-900">
                          {formatVND(order.totalAmount)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${st.badgeClass}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {formatDateTime(order.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                      Chưa có đơn hàng nào
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Order Breakdown + Low Stock */}
        <div className="lg:col-span-4 space-y-6">
          {/* Status Distribution */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Phân bổ đơn hàng</h2>
            <div className="space-y-3">
              {Object.entries(ORDER_STATUS_MAP).map(([key, meta]) => {
                const count = stats.ordersByStatus?.[key] || 0;
                const pct = Math.round((count / totalOrdersForBar) * 100);
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">{meta.label}</span>
                      <span className="text-slate-900">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${meta.dotClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Low Stock Products */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h2 className="text-base font-extrabold text-slate-900">Sắp hết hàng</h2>
            </div>
            <div className="space-y-3">
              {stats.lowStockProducts?.length ? (
                stats.lowStockProducts.map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <img
                      src={p.thumbnail || FALLBACK_PHONE_IMG}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_PHONE_IMG;
                      }}
                      alt={p.name}
                      className="w-10 h-10 rounded-lg bg-slate-50 object-contain p-1 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400">{p.brand}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-extrabold">
                      Còn {p.stock}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">Tất cả sản phẩm đều còn tồn kho dồi dào.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
