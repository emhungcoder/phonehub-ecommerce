import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import {
  LayoutDashboard,
  Smartphone,
  ShoppingBag,
  MessageSquare,
  Store,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { BACKEND_ORIGIN } from '../../utils/format';
import { playMessagePing } from '../../utils/sound';

const NAV_ITEMS = [
  { to: '/admin', end: true, icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/admin/products', end: false, icon: Smartphone, label: 'Quản lý sản phẩm' },
  { to: '/admin/orders', end: false, icon: ShoppingBag, label: 'Quản lý đơn hàng' },
  { to: '/admin/chat', end: false, icon: MessageSquare, label: 'Chat khách hàng', isChat: true },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await axiosClient.get('/admin/chats/rooms');
      const total = (res.data || []).reduce((sum, r) => sum + Number(r.unreadCount || 0), 0);
      setUnreadChatCount(total);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();

    const handleSync = () => fetchUnreadCount();
    window.addEventListener('phonehub:admin-chat-updated', handleSync);

    // Subscribe globally in Admin Portal so Admin sees red dot + toast on ANY admin tab!
    const client = new Client({
      webSocketFactory: () => new SockJS(`${BACKEND_ORIGIN}/ws`),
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
              toast.info(`Tin nhắn mới từ ${msg.senderName || 'Khách hàng'}: "${preview}"`);
            }
          } catch {
            // ignore
          }
        });
      },
    });
    client.activate();

    return () => {
      window.removeEventListener('phonehub:admin-chat-updated', handleSync);
      client.deactivate();
    };
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (location.pathname === '/admin/chat') {
      fetchUnreadCount();
    }
  }, [location.pathname, fetchUnreadCount]);

  const handleLogout = () => {
    logout();
    toast.info('Đã đăng xuất tài khoản quản trị');
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-100">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-blue-700 text-white flex items-center justify-center shadow-sm">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="leading-tight">
          <p className="text-base font-extrabold text-slate-900">
            Phone<span className="text-[#2563EB]">Hub</span>
          </p>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Admin Portal
          </p>
        </div>
      </div>

      <nav className="flex-1 p-3.5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const showBadge = item.isChat && unreadChatCount > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <span className="relative">
                  <Icon className="w-4 h-4" />
                  {showBadge && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#EF4444] ring-2 ring-white animate-pulse" />
                  )}
                </span>
                {item.label}
              </span>

              {showBadge && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-extrabold flex items-center justify-center shadow-sm">
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-100 space-y-1.5">
        <Link
          to="/"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#2563EB] transition-colors"
        >
          <Store className="w-4 h-4" />
          Xem cửa hàng
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full shadow-2xl">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden relative p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
              {unreadChatCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-white animate-pulse" />
              )}
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
              Hệ thống quản trị PhoneHub
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick Notification Bell for Customer Messages */}
            <Link
              to="/admin/chat"
              title="Tin nhắn khách hàng"
              className="relative p-2 rounded-xl text-slate-600 hover:bg-blue-50 hover:text-[#2563EB] transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadChatCount > 0 && (
                <span className="absolute top-1 right-1 flex items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
                  <span className="relative min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                </span>
              )}
            </Link>

            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-800">{user?.fullName}</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white font-extrabold text-sm flex items-center justify-center">
              {user?.fullName?.charAt(0)?.toUpperCase() || 'A'}
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
