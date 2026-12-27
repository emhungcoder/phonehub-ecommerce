import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import {
  MessageSquare,
  Send,
  Wifi,
  WifiOff,
  User,
  Search,
  Zap,
  Plus,
  Trash2,
  X,
  Phone,
  MapPin,
  Award,
  ShoppingBag,
  ShieldCheck,
  Store,
  Settings2,
  ExternalLink,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ProductImage from '../../components/ProductImage';
import {
  BACKEND_ORIGIN,
  ORDER_STATUS_MAP,
  formatDateTime,
  formatVND,
  getApiErrorMessage,
} from '../../utils/format';

export default function AdminChatPage() {
  const { user, token, isSuperAdmin } = useAuth();
  const toast = useToast();

  const [rooms, setRooms] = useState([]);
  const [roomQuery, setRoomQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [activeRoomId, setActiveRoomId] = useState('');
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [connected, setConnected] = useState(false);

  // Customer Context
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  // Canned Responses
  const [cannedList, setCannedList] = useState([]);
  const [showCannedPicker, setShowCannedPicker] = useState(false);
  const [manageCannedOpen, setManageCannedOpen] = useState(false);
  const [cannedForm, setCannedForm] = useState({
    title: '',
    shortcut: '',
    category: 'Tư vấn',
    content: '',
  });
  const [savingCanned, setSavingCanned] = useState(false);

  const clientRef = useRef(null);
  const activeRoomRef = useRef('');
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    activeRoomRef.current = activeRoomId;
  }, [activeRoomId]);

  const loadRooms = async () => {
    try {
      const res = await axiosClient.get('/admin/chats/rooms');
      const list = res.data || [];
      setRooms(list);
      if (!activeRoomRef.current && list.length > 0) {
        setActiveRoomId(list[0].roomId);
      }
    } catch {
      // ignore
    }
  };

  const loadCannedResponses = async () => {
    try {
      const res = await axiosClient.get('/admin/canned-responses', {
        params: { activeOnly: true },
      });
      setCannedList(res.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadRooms();
    loadCannedResponses();

    const client = new Client({
      webSocketFactory: () => new SockJS(`${BACKEND_ORIGIN}/ws`),
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      reconnectDelay: 5000,
      onConnect: () => {
        setConnected(true);
        client.subscribe('/topic/admin/chats', (frame) => {
          try {
            const msg = JSON.parse(frame.body);
            loadRooms();
            if (msg.roomId === activeRoomRef.current) {
              setMessages((prev) =>
                prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
              );
              if (msg.senderRole === 'CUSTOMER') {
                axiosClient
                  .patch(`/admin/chats/rooms/${encodeURIComponent(msg.roomId)}/read`)
                  .then(() => {
                    loadRooms();
                    window.dispatchEvent(new CustomEvent('phonehub:admin-chat-updated'));
                  })
                  .catch(() => {});
              }
            }
          } catch {
            // ignore
          }
        });
      },
      onDisconnect: () => setConnected(false),
      onWebSocketClose: () => setConnected(false),
    });

    client.activate();
    clientRef.current = client;

    return () => {
      client.deactivate();
      clientRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    if (!activeRoomId) {
      setContext(null);
      return;
    }

    axiosClient
      .get(`/chat/rooms/${encodeURIComponent(activeRoomId)}/messages`)
      .then((res) => setMessages(res.data || []))
      .catch(() => {});

    axiosClient
      .patch(`/admin/chats/rooms/${encodeURIComponent(activeRoomId)}/read`)
      .then(() => {
        setRooms((prev) =>
          prev.map((r) => (r.roomId === activeRoomId ? { ...r, unreadCount: 0 } : r))
        );
        window.dispatchEvent(new CustomEvent('phonehub:admin-chat-updated'));
      })
      .catch(() => {});

    setLoadingContext(true);
    axiosClient
      .get(`/admin/chats/rooms/${encodeURIComponent(activeRoomId)}/context`)
      .then((res) => setContext(res.data))
      .catch(() => setContext(null))
      .finally(() => setLoadingContext(false));
  }, [activeRoomId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const filteredRooms = useMemo(() => {
    const q = roomQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (unreadOnly && !(r.unreadCount > 0)) return false;
      if (!q) return true;
      return (
        r.customerName?.toLowerCase().includes(q) ||
        r.lastMessage?.toLowerCase().includes(q) ||
        r.roomId?.toLowerCase().includes(q)
      );
    });
  }, [rooms, roomQuery, unreadOnly]);

  // Slash-command filter when typing "/" in reply box
  const slashMatches = useMemo(() => {
    const trimmed = reply.trim();
    if (!trimmed.startsWith('/')) return [];
    const kw = trimmed.toLowerCase();
    return cannedList.filter(
      (c) =>
        c.shortcut.toLowerCase().includes(kw) ||
        c.title.toLowerCase().includes(kw.slice(1))
    );
  }, [reply, cannedList]);

  const applyCanned = (item) => {
    setReply(item.content);
    setShowCannedPicker(false);
    inputRef.current?.focus();
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    const text = reply.trim();
    if (!text || !activeRoomId) return;
    setReply('');
    setShowCannedPicker(false);

    const payload = {
      roomId: activeRoomId,
      senderId: user?.id || null,
      senderName: user?.fullName || 'Tư vấn viên PhoneHub',
      senderRole: 'ADMIN',
      content: text,
    };

    if (clientRef.current && clientRef.current.connected) {
      clientRef.current.publish({
        destination: '/app/chat.send',
        body: JSON.stringify(payload),
      });
    } else {
      const res = await axiosClient.post(
        `/chat/rooms/${encodeURIComponent(activeRoomId)}/messages`,
        payload
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
      );
      loadRooms();
    }
  };

  const handleCreateCanned = async (e) => {
    e.preventDefault();
    setSavingCanned(true);
    try {
      await axiosClient.post('/admin/canned-responses', cannedForm);
      toast.success('Đã thêm tin nhắn mẫu mới');
      setCannedForm({ title: '', shortcut: '', category: 'Tư vấn', content: '' });
      loadCannedResponses();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingCanned(false);
    }
  };

  const handleDeleteCanned = async (id) => {
    if (!window.confirm('Xóa tin nhắn mẫu này?')) return;
    try {
      await axiosClient.delete(`/admin/canned-responses/${id}`);
      toast.success('Đã xóa tin nhắn mẫu');
      loadCannedResponses();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Hỗ trợ khách hàng trực tuyến
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Gõ <kbd className="px-1 py-0.5 rounded bg-slate-200 text-slate-700 font-mono text-[10px]">/</kbd> để chọn nhanh tin nhắn mẫu • Xem trực tiếp ngữ cảnh đơn hàng của khách ở cột phải.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setManageCannedOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Settings2 className="w-3.5 h-3.5" /> Quản lý tin nhắn mẫu ({cannedList.length})
            </button>
          )}
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
              connected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {connected ? 'Trực tuyến' : 'Đang kết nối lại'}
          </span>
        </div>
      </div>

      {/* 3-Column Helpdesk Shell */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-xl border border-slate-200 overflow-hidden h-[660px]">
        {/* Col 1: Rooms Inbox */}
        <div className="lg:col-span-3 border-r border-slate-200 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-200 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={roomQuery}
                onChange={(e) => setRoomQuery(e.target.value)}
                placeholder="Tìm khách hàng..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-slate-900"
              />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-500">
                Hội thoại ({filteredRooms.length})
              </span>
              <button
                type="button"
                onClick={() => setUnreadOnly((v) => !v)}
                className={`px-2 py-0.5 rounded font-medium ${
                  unreadOnly ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                Chưa đọc
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredRooms.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Không có hội thoại nào
              </div>
            ) : (
              filteredRooms.map((room) => (
                <button
                  key={room.roomId}
                  type="button"
                  onClick={() => setActiveRoomId(room.roomId)}
                  className={`w-full px-3.5 py-3 text-left transition-colors flex items-start gap-2.5 ${
                    activeRoomId === room.roomId ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="relative w-8 h-8 rounded-lg bg-slate-200/80 text-slate-700 flex items-center justify-center shrink-0 text-xs font-semibold">
                    {room.customerName?.charAt(0)?.toUpperCase() || <User className="w-4 h-4" />}
                    {room.unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {room.customerName}
                      </p>
                      {room.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-semibold tabular-nums">
                          {room.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{room.lastMessage}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                      {formatDateTime(room.lastMessageAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Col 2: Conversation Thread + Quick Replies */}
        <div className="lg:col-span-6 border-r border-slate-200 flex flex-col overflow-hidden">
          {!activeRoomId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2 p-6">
              <MessageSquare className="w-8 h-8 text-slate-300" />
              <p className="text-xs font-medium">Chọn một cuộc hội thoại ở cột trái</p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {context?.fullName ||
                      rooms.find((r) => r.roomId === activeRoomId)?.customerName ||
                      activeRoomId}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">{activeRoomId}</p>
                </div>
                {context?.membershipTierName && (
                  <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                    {!context.membershipTier || context.membershipTier === 'MEMBER'
                      ? 'Thành viên'
                      : `Hạng ${context.membershipTierName}`}
                  </span>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F9FAFB]">
                {messages.map((m) => {
                  const isAdminMsg = m.senderRole === 'ADMIN';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                        {m.senderName} • {formatDateTime(m.createdAt)}
                      </span>
                      <div
                        className={`max-w-[82%] rounded-xl px-3.5 py-2 text-[13px] leading-relaxed ${
                          isAdminMsg
                            ? 'bg-slate-900 text-white rounded-br-xs'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs'
                        }`}
                      >
                        {m.productId && (
                          <Link
                            to={`/products/${m.productId}`}
                            target="_blank"
                            className={`mb-2 p-2 rounded-lg border flex items-center gap-2.5 transition-colors ${
                              isAdminMsg
                                ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                                : 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-slate-100'
                            }`}
                          >
                            <div className="w-10 h-10 rounded bg-white p-1 shrink-0 overflow-hidden border border-slate-200/70">
                              <ProductImage
                                src={m.productThumbnail}
                                alt={m.productName}
                                iconClassName="w-4 h-4 text-slate-300"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{m.productName}</p>
                              <p
                                className={`text-[11px] font-semibold tabular-nums ${
                                  isAdminMsg ? 'text-amber-300' : 'text-red-600'
                                }`}
                              >
                                {formatVND(m.productPrice)}
                              </p>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                          </Link>
                        )}
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* Canned Responses Quick Bar & Slash Suggestions */}
              <div className="relative border-t border-slate-200 bg-white">
                {(showCannedPicker || slashMatches.length > 0) && (
                  <div className="absolute bottom-full left-3 right-3 mb-1.5 bg-white rounded-xl border border-slate-200 shadow-lg max-h-60 overflow-y-auto z-20 divide-y divide-slate-100">
                    <div className="px-3 py-2 bg-slate-50 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>Tin nhắn mẫu (nhấn để chèn)</span>
                      <button
                        type="button"
                        onClick={() => setShowCannedPicker(false)}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {(slashMatches.length > 0 ? slashMatches : cannedList).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyCanned(c)}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{c.title}</span>
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {c.shortcut}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {c.content}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick pills strip */}
                {cannedList.length > 0 && (
                  <div className="px-3 pt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setShowCannedPicker((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold shrink-0"
                    >
                      <Zap className="w-3 h-3" /> Mẫu nhanh
                    </button>
                    {cannedList.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyCanned(c)}
                        className="px-2 py-1 rounded-md border border-slate-200 hover:border-slate-400 text-[11px] text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                        title={c.content}
                      >
                        {c.shortcut} · {c.title}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendReply} className="p-3 flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Nhập tin nhắn hoặc gõ / để dùng tin nhắn mẫu..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 focus:border-slate-900 text-xs outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!reply.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" /> Gửi
                  </button>
                </form>
              </div>
            </>
          )}
        </div>

        {/* Col 3: Customer Context Panel */}
        <div className="lg:col-span-3 flex flex-col overflow-hidden bg-white">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50">
            <p className="text-xs font-semibold text-slate-900">Ngữ cảnh khách hàng</p>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {!activeRoomId ? (
              <p className="text-xs text-slate-400">Chưa chọn hội thoại.</p>
            ) : loadingContext ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-14 rounded-lg bg-slate-100" />
                <div className="h-20 rounded-lg bg-slate-100" />
                <div className="h-32 rounded-lg bg-slate-100" />
              </div>
            ) : !context ? (
              <p className="text-xs text-slate-400">
                Không có dữ liệu hồ sơ khách hàng cho phòng này.
              </p>
            ) : (
              <>
                {/* Profile Summary */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                      {context.fullName?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {context.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{context.email}</p>
                    </div>
                  </div>
                  {context.phone && (
                    <p className="text-[11px] text-slate-600 flex items-center gap-1.5 pt-1">
                      <Phone className="w-3 h-3 text-slate-400" /> {context.phone}
                    </p>
                  )}
                  {context.address && (
                    <p className="text-[11px] text-slate-600 flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                      <span>{context.address}</span>
                    </p>
                  )}
                </div>

                {/* Key Value Metrics */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] text-slate-500">Tổng chi tiêu</p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {formatVND(context.totalSpent)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] text-slate-500">Điểm thưởng</p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5 tabular-nums flex items-center gap-1">
                      <Award className="w-3 h-3 text-amber-600" />
                      {context.loyaltyPoints} điểm
                    </p>
                  </div>
                </div>

                {/* Quick Counters */}
                <div className="space-y-1.5 text-[11px] border-y border-slate-100 py-3">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-slate-400" /> Đơn đã đặt / hoàn thành
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {context.totalOrders} / {context.completedOrders}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-400" /> Bảo hành IMEI hiệu lực
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {context.activeWarrantiesCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-slate-400" /> Phiếu giữ hàng 24h
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {context.activeReservationsCount}
                    </span>
                  </div>
                </div>

                {/* Recent Orders */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Đơn hàng gần đây
                    </p>
                    <Link
                      to="/admin/orders"
                      className="text-[11px] text-slate-600 hover:text-slate-900 underline"
                    >
                      Mở đơn
                    </Link>
                  </div>

                  {context.recentOrders?.length ? (
                    <div className="space-y-2">
                      {context.recentOrders.map((ord) => {
                        const st = ORDER_STATUS_MAP[ord.status] || ORDER_STATUS_MAP.PENDING;
                        return (
                          <div
                            key={ord.id}
                            className="p-2.5 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[11px] font-semibold text-slate-900">
                                {ord.orderCode}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${st.badgeClass}`}
                              >
                                {st.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 truncate">
                              {ord.primaryItemName}
                              {ord.itemCount > 1 ? ` (+${ord.itemCount - 1})` : ''}
                            </p>
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span className="tabular-nums">{formatDateTime(ord.createdAt)}</span>
                              <span className="font-semibold text-slate-800 tabular-nums">
                                {formatVND(ord.totalAmount)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Khách chưa có đơn hàng nào.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Super Admin Modal: Manage Canned Responses */}
      {manageCannedOpen && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Quản lý tin nhắn mẫu (Quick Replies)</h2>
              <button
                type="button"
                onClick={() => setManageCannedOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-5">
              <form
                onSubmit={handleCreateCanned}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <p className="text-xs font-semibold text-slate-800">Thêm mẫu trả lời mới</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Tiêu đề (VD: Hỗ trợ thu cũ)"
                    value={cannedForm.title}
                    onChange={(e) => setCannedForm({ ...cannedForm, title: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-slate-900"
                  />
                  <input
                    required
                    placeholder="Phím tắt (VD: /thucu)"
                    value={cannedForm.shortcut}
                    onChange={(e) => setCannedForm({ ...cannedForm, shortcut: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-slate-900"
                  />
                  <input
                    placeholder="Nhóm (VD: Khuyến mãi)"
                    value={cannedForm.category}
                    onChange={(e) => setCannedForm({ ...cannedForm, category: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-slate-900"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  placeholder="Nội dung tin nhắn mẫu..."
                  value={cannedForm.content}
                  onChange={(e) => setCannedForm({ ...cannedForm, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-slate-900"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingCanned}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Lưu tin nhắn mẫu
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {cannedList.map((c) => (
                  <div key={c.id} className="p-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900">{c.title}</span>
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {c.shortcut}
                        </span>
                        <span className="text-[10px] text-slate-400">{c.category}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{c.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCanned(c.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
