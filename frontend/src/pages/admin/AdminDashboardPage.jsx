import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  AlertTriangle,
  MessageSquare,
  Package,
  Boxes,
  ShoppingBag,
  TrendingUp,
  Download,
  RefreshCcw,
  Repeat2,
  Wrench,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ProductImage from '../../components/ProductImage';
import {
  CATEGORY_MAP,
  ORDER_STATUS_MAP,
  formatDateTime,
  formatVND,
  getApiErrorMessage,
} from '../../utils/format';

export default function AdminDashboardPage() {
  const { isSuperAdmin } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [topTab, setTopTab] = useState('ALL');
  const [chartRange, setChartRange] = useState('7d');
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await axiosClient.get('/admin/dashboard/export-orders', {
        params: {
          from: exportFrom || undefined,
          to: exportTo || undefined,
          status: exportStatus || undefined,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `PhoneHub-Orders-Report${exportFrom ? `-${exportFrom}` : ''}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Đã xuất báo cáo đơn hàng CSV (mở trực tiếp bằng Excel)');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Xuất báo cáo CSV thất bại'));
    } finally {
      setExporting(false);
    }
  };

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

  const filteredTopSelling = useMemo(() => {
    const list = stats?.topSellingProducts || [];
    if (topTab === 'PHONE') return list.filter((p) => (p.category || 'PHONE') === 'PHONE');
    if (topTab === 'ACCESSORY') return list.filter((p) => (p.category || 'PHONE') !== 'PHONE');
    return list;
  }, [stats, topTab]);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
        <div className="h-72 bg-white rounded-xl border border-slate-200" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
        {error || 'Không thể tải dữ liệu thống kê'}
      </div>
    );
  }

  const pendingOrders = stats.ordersByStatus?.PENDING || 0;
  const totalOrdersForBar = Math.max(1, stats.totalOrders || 1);
  const revenueChartData = (
    chartRange === '30d' ? stats.revenueSeries30d : stats.revenueSeries7d
  ) || [];
  const periodRevenueTotal = revenueChartData.reduce(
    (sum, pt) => sum + Number(pt.revenue || 0),
    0
  );
  const periodOrderTotal = revenueChartData.reduce(
    (sum, pt) => sum + Number(pt.orderCount || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Tổng quan vận hành
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi doanh thu, tiến độ đơn hàng, tồn kho và sản phẩm bán chạy theo thời gian thực.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-slate-500" />
            Xử lý đơn ({pendingOrders})
          </Link>
          <Link
            to="/admin/inventory"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <Boxes className="w-3.5 h-3.5 text-slate-500" />
            Cập nhật kho
          </Link>
          {isSuperAdmin && (
            <Link
              to="/admin/products"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white transition-colors"
            >
              <Package className="w-3.5 h-3.5" />
              Quản lý sản phẩm
            </Link>
          )}
        </div>
      </div>

      {/* 4 Flat Executive Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Doanh thu ghi nhận</span>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 mt-2 tabular-nums tracking-tight">
            {formatVND(stats.totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Tổng đơn không tính đơn hủy ({stats.totalOrders} đơn)
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Đơn chờ xử lý</span>
            <ShoppingBag className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-semibold text-slate-900 tabular-nums">{pendingOrders}</p>
            <span className="text-xs text-slate-400">/ {stats.totalOrders} tổng đơn</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {stats.ordersByStatus?.SHIPPING || 0} đang giao • {stats.ordersByStatus?.COMPLETED || 0} hoàn thành
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Danh mục &amp; Cảnh báo kho</span>
            <Boxes className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.totalProducts}
            </p>
            <span className="text-xs text-slate-400">
              ({stats.phoneCount || 0} ĐT • {stats.accessoryCount || 0} PK)
            </span>
          </div>
          <p className="text-[11px] mt-1">
            <span className={stats.outOfStockCount > 0 ? 'text-red-600 font-medium' : 'text-slate-500'}>
              {stats.outOfStockCount || 0} hết hàng
            </span>
            <span className="text-slate-300 mx-1.5">•</span>
            <span className={stats.lowStockCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
              {stats.lowStockCount || 0} sắp hết (&le;10)
            </span>
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Khách hàng &amp; Hỗ trợ</span>
            <MessageSquare className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.totalCustomers}
            </p>
            <span className="text-xs text-slate-400">tài khoản</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span className={stats.unreadChatCount > 0 ? 'text-red-600 font-semibold' : 'text-slate-500'}>
              {stats.unreadChatCount || 0} tin nhắn chưa đọc
            </span>
            <Link to="/admin/chat" className="text-slate-700 hover:text-slate-900 font-medium underline">
              Mở chat
            </Link>
          </div>
        </div>
      </div>

      {/* Revenue Trend Chart (7d / 30d) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Biểu đồ doanh thu theo ngày</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Tổng {chartRange === '30d' ? '30 ngày' : '7 ngày'} gần nhất:{' '}
              <strong className="text-slate-900">{formatVND(periodRevenueTotal)}</strong> ({periodOrderTotal} đơn)
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {[
              { id: '7d', label: '7 ngày' },
              { id: '30d', label: '30 ngày' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setChartRange(r.id)}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  chartRange === r.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueChartData} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="opsRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F172A" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#0F172A" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => (v >= 1_000_000 ? `${Math.round(v / 1_000_000)}tr` : v)}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={46}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                }}
                formatter={(value, name) =>
                  name === 'revenue'
                    ? [formatVND(value), 'Doanh thu']
                    : [`${value} đơn`, 'Số đơn']
                }
                labelFormatter={(label) => `Ngày ${label}`}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#0F172A"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#opsRevGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Brand Revenue + After-Sales & Refund Health + CSV Export */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Revenue by Brand BarChart */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Doanh thu theo thương hiệu</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cơ cấu doanh thu các đơn không hủy theo từng hãng
            </p>
          </div>
          {stats.revenueByBrand?.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.revenueByBrand} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="brand" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => (v >= 1_000_000 ? `${Math.round(v / 1_000_000)}tr` : v)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [formatVND(val), 'Doanh thu']}
                  />
                  <Bar dataKey="revenue" fill="#0F172A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-8 text-center">Chưa có dữ liệu doanh thu theo hãng.</p>
          )}
        </div>

        {/* Cancel Rate / Refund / After-Sales Summary + Export */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Hủy đơn, Hoàn tiền &amp; Hậu mãi</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <p className="text-slate-500">Tỉ lệ hủy đơn</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                  {Number(stats.cancelRatePercent || 0).toFixed(1)}%
                </p>
                <p className="text-[11px] text-slate-400">{stats.cancelledOrdersCount || 0} đơn đã hủy</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80">
                <p className="text-amber-800 flex items-center gap-1">
                  <RefreshCcw className="w-3.5 h-3.5" /> Chờ hoàn tiền
                </p>
                <p className="text-lg font-semibold text-amber-900 tabular-nums mt-0.5">
                  {stats.pendingRefundCount || 0} đơn
                </p>
                <p className="text-[11px] text-amber-700 truncate">
                  Đã hoàn: {formatVND(stats.refundedTotalAmount || 0)}
                </p>
              </div>
              <Link
                to="/admin/operations"
                className="p-3 rounded-lg bg-blue-50/60 border border-blue-200/70 hover:bg-blue-50 transition-colors"
              >
                <p className="text-blue-800 flex items-center gap-1">
                  <Repeat2 className="w-3.5 h-3.5" /> Thu cũ chờ duyệt
                </p>
                <p className="text-lg font-semibold text-blue-900 tabular-nums mt-0.5">
                  {stats.pendingTradeInCount || 0}
                </p>
              </Link>
              <Link
                to="/admin/operations"
                className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 hover:bg-slate-100 transition-colors"
              >
                <p className="text-slate-700 flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5" /> RMA mới tiếp nhận
                </p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                  {stats.pendingRmaCount || 0}
                </p>
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">Xuất báo cáo đơn hàng (Excel/CSV)</h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={exportFrom}
                onChange={(e) => setExportFrom(e.target.value)}
                aria-label="Từ ngày"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 outline-none focus:border-slate-900"
              />
              <input
                type="date"
                value={exportTo}
                onChange={(e) => setExportTo(e.target.value)}
                aria-label="Đến ngày"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 outline-none focus:border-slate-900"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={exportStatus}
                onChange={(e) => setExportStatus(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white outline-none"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="PENDING">Chờ xác nhận</option>
                <option value="SHIPPING">Đang giao</option>
                <option value="COMPLETED">Hoàn thành</option>
                <option value="CANCELLED">Đã hủy</option>
              </select>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold whitespace-nowrap"
              >
                {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Tải CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Top Selling Products Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Top sản phẩm bán chạy</h2>
            <p className="text-xs text-slate-500">
              Xếp hạng theo số lượng bán ra và doanh thu ước tính
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'PHONE', label: 'Điện thoại' },
              { id: 'ACCESSORY', label: 'Phụ kiện' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopTab(t.id)}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  topTab === t.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-2.5 w-12">#</th>
                <th className="px-4 py-2.5">Sản phẩm</th>
                <th className="px-4 py-2.5">Loại</th>
                <th className="px-4 py-2.5 text-right">Đơn giá</th>
                <th className="px-4 py-2.5 text-right">Đã bán</th>
                <th className="px-4 py-2.5 text-right">Doanh thu</th>
                <th className="px-5 py-2.5 text-right">Tồn kho</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTopSelling.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400 text-xs">
                    Chưa có dữ liệu sản phẩm bán chạy trong nhóm này
                  </td>
                </tr>
              ) : (
                filteredTopSelling.slice(0, 8).map((item, idx) => (
                  <tr key={item.productId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200/70 p-1 shrink-0 overflow-hidden">
                          <ProductImage
                            src={item.thumbnail}
                            alt={item.name}
                            iconClassName="w-4 h-4 text-slate-300"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate max-w-[260px]">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{item.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                          (item.category || 'PHONE') === 'PHONE'
                            ? 'bg-slate-50 text-slate-700 border-slate-200'
                            : 'bg-blue-50/70 text-blue-700 border-blue-200/70'
                        }`}
                      >
                        {CATEGORY_MAP[item.category]?.shortLabel || 'Điện thoại'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                      {formatVND(item.price)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {item.unitsSold.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatVND(item.revenue)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium ${
                          item.stock <= 0
                            ? 'bg-red-50 text-red-700'
                            : item.stock <= 10
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.stock}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Orders */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Đơn hàng gần đây</h2>
            <Link
              to="/admin/orders"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              Xem tất cả <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-2.5">Mã đơn</th>
                  <th className="px-4 py-2.5">Khách hàng</th>
                  <th className="px-4 py-2.5 text-right">Tổng tiền</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-5 py-2.5 text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentOrders?.length ? (
                  stats.recentOrders.map((order) => {
                    const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.PENDING;
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900">
                          {order.orderCode}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">{order.shippingName}</p>
                          <p className="text-[11px] text-slate-400">{order.shippingPhone}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatVND(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium ${st.badgeClass}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right text-xs text-slate-500 tabular-nums">
                          {formatDateTime(order.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-400 text-xs">
                      Chưa có đơn hàng nào
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Order Breakdown & Low Stock */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Phân bổ trạng thái đơn</h2>
            <div className="space-y-2.5">
              {Object.entries(ORDER_STATUS_MAP).map(([key, meta]) => {
                const count = stats.ordersByStatus?.[key] || 0;
                const pct = Math.round((count / totalOrdersForBar) * 100);
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">{meta.label}</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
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

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-slate-900">Cảnh báo tồn kho thấp</h2>
              </div>
              <Link
                to="/admin/inventory"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
              >
                Nhập kho
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {stats.lowStockProducts?.length ? (
                stats.lowStockProducts.map((p) => (
                  <div key={p.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-md bg-slate-50 border border-slate-200/70 p-0.5 shrink-0 overflow-hidden">
                      <ProductImage
                        src={p.thumbnail}
                        alt={p.name}
                        iconClassName="w-4 h-4 text-slate-300"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-800 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400">{p.brand}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums ${
                        p.stock <= 0 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      Còn {p.stock}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 py-2">Tồn kho hiện tại ổn định.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
