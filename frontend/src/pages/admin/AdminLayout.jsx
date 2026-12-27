import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  MessageSquare,
  Boxes,
  History,
  Tag,
  Ticket,
  Users,
  ShieldCheck,
  Store,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronRight,
  Lock,
  RefreshCcw,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { BACKEND_ORIGIN, formatDateTime, formatVND } from '../../utils/format';
import { playMessagePing } from '../../utils/sound';

const PAGE_TITLES = {
  '/admin': 'Tổng quan vận hành',
  '/admin/orders': 'Xử lý đơn hàng',
  '/admin/inventory': 'Quản lý tồn kho',
  '/admin/operations': 'Giữ hàng 24h & Bảo hành IMEI',
  '/admin/chat': 'Hỗ trợ khách hàng',
  '/admin/products': 'Danh mục sản phẩm',
  '/admin/brands': 'Quản lý thương hiệu',
  '/admin/vouchers': 'Khuyến mãi & Voucher',
  '/admin/users': 'Nhân sự & Tài khoản',
  '/admin/activity-logs': 'Nhật ký hoạt động',
};

export default function AdminLayout() {
  const { user, token, isSuperAdmin, isStaff, roleLabel, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [unassignedPendingCount, setUnassignedPendingCount] = useState(0);
  const [pendingRefundCount, setPendingRefundCount] = useState(0);
  const [recentOrderAlerts, setRecentOrderAlerts] = useState([]);
  const [bellOpen, setBellOpen] = useState(false);

  const bellRef = useRef(null);
  const toastRef = useRef(toast);

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await axiosClient.get('/admin/chats/rooms');
      const total = (res.data || []).reduce((sum, r) => sum + Number(r.unreadCount || 0), 0);
      setUnreadChatCount(total);
    } catch {
      // ignore
    }
  }, []);

  const fetchPendingOrders = useCallback(async () => {
    try {
      const res = await axiosClient.get('/admin/orders/pending-count');
      setPendingOrderCount(Number(res.data?.pendingCount || 0));
      setUnassignedPendingCount(Number(res.data?.unassignedPendingCount || 0));
      setPendingRefundCount(Number(res.data?.pendingRefundCount || 0));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    setBellOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    fetchUnreadCount();
    fetchPendingOrders();

    const handleChatSync = () => fetchUnreadCount();
    const handleOrderSync = () => fetchPendingOrders();

    window.addEventListener('phonehub:admin-chat-updated', handleChatSync);
    window.addEventListener('phonehub:admin-order-updated', handleOrderSync);

    const client = new Client({
      webSocketFactory: () => new SockJS(`${BACKEND_ORIGIN}/ws`),
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe('/topic/admin/chats', (frame) => {
          try {
            const msg = JSON.parse(frame.body);
            if (msg.senderRole === 'CUSTOMER') {
              playMessagePing();
              fetchUnreadCount();
              const preview =
                msg.content && msg.content.length > 55
                  ? `${msg.content.slice(0, 55)}...`
                  : msg.content || 'Tin nhắn mới';
              toastRef.current.info(`Tin nhắn mới từ ${msg.senderName || 'Khách hàng'}: "${preview}"`);
            }
          } catch {
            // ignore
          }
        });

        client.subscribe('/topic/admin/orders', (frame) => {
          try {
            const evt = JSON.parse(frame.body);
            fetchPendingOrders();
            if (evt.eventType === 'NEW_ORDER') {
              playMessagePing();
              setRecentOrderAlerts((prev) => [evt, ...prev].slice(0, 5));
              toastRef.current.info(
                `Đơn hàng mới #${evt.orderCode} từ ${evt.customerName} (${formatVND(evt.totalAmount)})`
              );
            } else if (evt.eventType === 'ORDER_CANCELLED') {
              playMessagePing();
              setRecentOrderAlerts((prev) => [evt, ...prev].slice(0, 5));
              toastRef.current.info(`Đơn hàng #${evt.orderCode} vừa bị hủy`);
            } else if (evt.eventType === 'ORDER_REFUNDED') {
              setRecentOrderAlerts((prev) => [evt, ...prev].slice(0, 5));
              toastRef.current.success(`Đã xác nhận hoàn tiền đơn #${evt.orderCode}`);
            }
            window.dispatchEvent(new CustomEvent('phonehub:admin-order-updated', { detail: evt }));
          } catch {
            // ignore
          }
        });
      },
    });
    client.activate();

    return () => {
      window.removeEventListener('phonehub:admin-chat-updated', handleChatSync);
      window.removeEventListener('phonehub:admin-order-updated', handleOrderSync);
      client.deactivate();
    };
  }, [fetchUnreadCount, fetchPendingOrders, token]);

  useEffect(() => {
    if (location.pathname === '/admin/chat') {
      fetchUnreadCount();
    }
    if (location.pathname === '/admin/orders') {
      fetchPendingOrders();
    }
  }, [location.pathname, fetchUnreadCount, fetchPendingOrders]);

  const handleLogout = () => {
    logout();
    toast.info('Đã đăng xuất phiên quản trị');
    navigate('/');
  };

  const totalAlerts = pendingOrderCount + pendingRefundCount + unreadChatCount;

  const operationsNav = [
    { to: '/admin', end: true, icon: LayoutDashboard, label: 'Tổng quan' },
    { to: '/admin/orders', end: false, icon: ShoppingBag, label: 'Đơn hàng', isOrders: true },
    { to: '/admin/inventory', end: false, icon: Boxes, label: 'Tồn kho' },
    { to: '/admin/operations', end: false, icon: ShieldCheck, label: 'Giữ hàng & Bảo hành' },
    { to: '/admin/chat', end: false, icon: MessageSquare, label: 'Chat khách hàng', isChat: true },
  ];

  const managementNav = [
    { to: '/admin/products', end: false, icon: Package, label: 'Sản phẩm' },
    { to: '/admin/brands', end: false, icon: Tag, label: 'Thương hiệu' },
    { to: '/admin/vouchers', end: false, icon: Ticket, label: 'Voucher' },
    { to: '/admin/users', end: false, icon: Users, label: 'Nhân sự & Tài khoản' },
    { to: '/admin/activity-logs', end: false, icon: History, label: 'Nhật ký hoạt động' },
  ];

  const currentPageTitle = PAGE_TITLES[location.pathname] || 'Bảng điều khiển';

  const renderNavItem = (item) => {
    const Icon = item.icon;
    const badgeCount = item.isChat
      ? unreadChatCount
      : item.isOrders
      ? pendingOrderCount
      : 0;
    const showBadge = badgeCount > 0;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={() => setSidebarOpen(false)}
        className={({ isActive }) =>
          `group relative flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
            isActive
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`
        }
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="relative shrink-0">
            <Icon className="w-4 h-4" />
            {showBadge && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
            )}
          </span>
          <span className="truncate">{item.label}</span>
        </span>
        {showBadge && (
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </NavLink>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
        <Link to="/admin" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-slate-900 text-white flex items-center justify-center font-bold text-xs tracking-tight">
            PH
          </div>
          <div className="leading-none">
            <p className="text-sm font-semibold text-slate-900 tracking-tight">PhoneHub</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Operations Console</p>
          </div>
        </Link>
      </div>

      {/* Role Summary Strip */}
      <div className="px-4 py-3 border-b border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-400">Vai trò hiện tại</span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
              isSuperAdmin
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {isSuperAdmin ? 'Super Admin' : 'Staff'}
          </span>
        </div>
        {isStaff && (
          <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">
            Quyền hạn: Đơn hàng, Tồn kho, Giữ hàng &amp; Chat hỗ trợ.
          </p>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Vận hành
          </p>
          <div className="space-y-0.5">{operationsNav.map(renderNavItem)}</div>
        </div>

        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Quản trị hệ thống</span>
            {!isSuperAdmin && <Lock className="w-3 h-3 text-slate-300" />}
          </p>
          {isSuperAdmin ? (
            <div className="space-y-0.5">{managementNav.map(renderNavItem)}</div>
          ) : (
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px] text-slate-500 leading-relaxed">
              Quản lý Sản phẩm &amp; Nhật ký hoạt động chỉ dành cho Super Admin.
            </div>
          )}
        </div>
      </nav>

      {/* Footer Actions */}
      <div className="p-3 border-t border-slate-200 space-y-0.5">
        <Link
          to="/"
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <Store className="w-4 h-4 text-slate-400" />
          Về cửa hàng
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full border-r border-slate-200">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-3.5 right-3 p-1.5 rounded-md text-slate-400 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden relative p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
              {totalAlerts > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
              )}
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
              <span className="hidden sm:inline">Admin</span>
              <ChevronRight className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
              <span className="text-sm font-semibold text-slate-900 truncate">
                {currentPageTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Notification Bell Dropdown */}
            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                title="Thông báo vận hành"
                aria-label="Thông báo đơn hàng và tin nhắn"
                className="relative p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {totalAlerts > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white tabular-nums">
                    {totalAlerts > 99 ? '99+' : totalAlerts}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-xl border border-slate-200 shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-900">Thông báo vận hành</p>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {totalAlerts} cần chú ý
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    <Link
                      to="/admin/orders"
                      onClick={() => setBellOpen(false)}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                          <ShoppingBag className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900">Đơn hàng chờ xác nhận</p>
                          <p className="text-[11px] text-slate-500">
                            {unassignedPendingCount > 0
                              ? `${unassignedPendingCount} đơn chưa có người nhận`
                              : 'Tất cả đơn chờ đã có người phụ trách'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                          pendingOrderCount > 0
                            ? 'bg-red-500 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {pendingOrderCount}
                      </span>
                    </Link>

                    <Link
                      to="/admin/orders"
                      onClick={() => setBellOpen(false)}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center shrink-0">
                          <RefreshCcw className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900">Đơn chờ hoàn tiền</p>
                          <p className="text-[11px] text-slate-500">Đơn đã thanh toán bị hủy</p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                          pendingRefundCount > 0
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {pendingRefundCount}
                      </span>
                    </Link>

                    <Link
                      to="/admin/chat"
                      onClick={() => setBellOpen(false)}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900">Tin nhắn khách hàng</p>
                          <p className="text-[11px] text-slate-500">Tin nhắn chưa đọc từ khách</p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                          unreadChatCount > 0
                            ? 'bg-red-500 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {unreadChatCount}
                      </span>
                    </Link>
                  </div>

                  {recentOrderAlerts.length > 0 && (
                    <div className="border-t border-slate-200 bg-slate-50/60">
                      <p className="px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Đơn mới trong phiên này
                      </p>
                      <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                        {recentOrderAlerts.map((evt, idx) => (
                          <Link
                            key={`${evt.orderId}-${idx}`}
                            to="/admin/orders"
                            onClick={() => setBellOpen(false)}
                            className="block px-4 py-2.5 hover:bg-white transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-semibold text-slate-900">
                                #{evt.orderCode}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-900 tabular-nums">
                                {formatVND(evt.totalAmount)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5 text-[10px] text-slate-500">
                              <span className="truncate">{evt.customerName}</span>
                              <span className="tabular-nums shrink-0">
                                {formatDateTime(evt.timestamp)}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="text-right hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-slate-900">{user?.fullName}</p>
                <p className="text-[11px] text-slate-500">{roleLabel}</p>
              </div>
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white font-semibold text-xs flex items-center justify-center">
                {user?.fullName?.charAt(0)?.toUpperCase() || 'A'}
              </div>
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 flex-1 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
