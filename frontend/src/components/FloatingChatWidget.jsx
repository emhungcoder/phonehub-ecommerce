import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import {
  MessageCircle,
  X,
  Send,
  Smartphone,
  Wifi,
  WifiOff,
  Lock,
  LogIn,
  PackagePlus,
  Search,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ProductImage from './ProductImage';
import { BACKEND_ORIGIN, CATEGORY_MAP, formatVND } from '../utils/format';
import { playMessagePing } from '../utils/sound';

export default function FloatingChatWidget() {
  const { user, token, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [viewingProduct, setViewingProduct] = useState(null);

  // Storefront Product Picker inside Chat
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerResults, setPickerResults] = useState([]);
  const [pickerLoading, setPickerLoading] = useState(false);

  const clientRef = useRef(null);
  const openRef = useRef(false);
  const toastRef = useRef(toast);
  const prevUnreadRef = useRef(0);
  const endRef = useRef(null);

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const roomId = useMemo(
    () => (isAuthenticated && user?.id ? `user-${user.id}` : null),
    [isAuthenticated, user?.id]
  );

  const markAsReadOnServer = useCallback(async (targetRoom) => {
    if (!targetRoom) return;
    try {
      await axiosClient.patch(`/chat/rooms/${encodeURIComponent(targetRoom)}/read-customer`);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    openRef.current = open;
    if (open && roomId) {
      setUnreadCount(0);
      prevUnreadRef.current = 0;
      markAsReadOnServer(roomId);
      axiosClient
        .get(`/chat/rooms/${encodeURIComponent(roomId)}/messages`)
        .then((res) => setMessages(res.data || []))
        .catch(() => {});
    }
  }, [open, roomId, markAsReadOnServer]);

  useEffect(() => {
    if (!roomId) {
      setMessages([]);
      setUnreadCount(0);
      prevUnreadRef.current = 0;
      setConnected(false);
    }
  }, [roomId]);

  // Detect if customer is currently viewing /products/:id
  useEffect(() => {
    const match = location.pathname.match(/^\/products\/(\d+)$/);
    if (!match) {
      setViewingProduct(null);
      return;
    }
    let mounted = true;
    axiosClient
      .get(`/products/${match[1]}`)
      .then((res) => {
        if (mounted) setViewingProduct(res.data);
      })
      .catch(() => {
        if (mounted) setViewingProduct(null);
      });
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  // Search products when customer opens the inline Product Picker
  useEffect(() => {
    if (!pickerOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setPickerLoading(true);
      try {
        const res = await axiosClient.get('/products', {
          params: {
            keyword: pickerQuery.trim() || undefined,
            sortBy: 'popular',
            size: 12,
          },
        });
        if (active) setPickerResults(res.data?.content || []);
      } catch {
        if (active) setPickerResults([]);
      } finally {
        if (active) setPickerLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pickerOpen, pickerQuery]);

  // Connect WebSocket + load persisted unread count for authenticated customer
  useEffect(() => {
    if (!roomId || isAdmin) return;

    let active = true;

    const loadInitial = async () => {
      try {
        const res = await axiosClient.get(`/chat/rooms/${encodeURIComponent(roomId)}/messages`);
        if (!active) return;
        const list = res.data || [];
        setMessages(list);

        if (openRef.current) {
          setUnreadCount(0);
          prevUnreadRef.current = 0;
          markAsReadOnServer(roomId);
        } else {
          const unread = list.filter((m) => m.senderRole === 'ADMIN' && !m.readByCustomer).length;
          setUnreadCount(unread);
          prevUnreadRef.current = unread;
          if (unread > 0) {
            toastRef.current.info(`Bạn có ${unread} tin nhắn mới chưa đọc từ PhoneHub`);
          }
        }
      } catch {
        // ignore
      }
    };

    loadInitial();

    const client = new Client({
      webSocketFactory: () => new SockJS(`${BACKEND_ORIGIN}/ws`),
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      reconnectDelay: 4000,
      onConnect: () => {
        if (!active) return;
        setConnected(true);
        client.subscribe(`/topic/chat/${roomId}`, (frame) => {
          try {
            const msg = JSON.parse(frame.body);
            setMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );

            if (msg.senderRole === 'ADMIN') {
              const isSystemOrderMsg =
                typeof msg.senderName === 'string' &&
                (msg.senderName.startsWith('Cập nhật đơn hàng') ||
                  msg.senderName.startsWith('Hoàn tiền · PhoneHub'));
              if (!isSystemOrderMsg) {
                playMessagePing();
              }
              if (openRef.current) {
                markAsReadOnServer(roomId);
              } else {
                setUnreadCount((c) => {
                  const next = c + 1;
                  prevUnreadRef.current = next;
                  return next;
                });
                if (!isSystemOrderMsg) {
                  const preview =
                    msg.content && msg.content.length > 55
                      ? `${msg.content.slice(0, 55)}...`
                      : msg.content || 'Bạn có tin nhắn mới';
                  toastRef.current.info(`Phản hồi mới từ PhoneHub: "${preview}"`);
                }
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

    const pollTimer = setInterval(async () => {
      if (!active || openRef.current) return;
      try {
        const res = await axiosClient.get(`/chat/rooms/${encodeURIComponent(roomId)}/unread`);
        const serverUnread = Number(res.data?.unreadCount || 0);
        if (serverUnread > prevUnreadRef.current) {
          playMessagePing();
          toastRef.current.info(`Bạn có ${serverUnread} tin nhắn mới từ PhoneHub`);
        }
        prevUnreadRef.current = serverUnread;
        setUnreadCount(serverUnread);
      } catch {
        // ignore
      }
    }, 8000);

    return () => {
      active = false;
      clearInterval(pollTimer);
      client.deactivate();
      clientRef.current = null;
    };
  }, [roomId, token, isAdmin, markAsReadOnServer]);

  const dispatchMessage = useCallback(
    async (text, productCard = null) => {
      if (!roomId || !isAuthenticated) return;
      const payload = {
        roomId,
        senderId: user.id,
        senderName: user.fullName || 'Khách hàng',
        senderRole: 'CUSTOMER',
        content: text,
        productId: productCard?.id || null,
        productName: productCard?.name || null,
        productThumbnail: productCard?.thumbnail || null,
        productPrice: productCard?.price || null,
      };

      if (clientRef.current && clientRef.current.connected) {
        clientRef.current.publish({
          destination: '/app/chat.send',
          body: JSON.stringify(payload),
        });
      } else {
        try {
          const res = await axiosClient.post(
            `/chat/rooms/${encodeURIComponent(roomId)}/messages`,
            payload
          );
          setMessages((prev) =>
            prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
          );
        } catch {
          toastRef.current.error('Không thể gửi tin nhắn, vui lòng thử lại');
        }
      }
    },
    [roomId, isAuthenticated, user]
  );

  // Listen to ProductDetailPage "Chat tư vấn sản phẩm này" button
  useEffect(() => {
    const handler = (event) => {
      const detail = event.detail;
      setOpen(true);
      if (detail?.product && isAuthenticated && roomId) {
        const variantLabel = [detail.color, detail.storage].filter(Boolean).join(' - ');
        const text = variantLabel
          ? `Tôi cần tư vấn về ${detail.product.name} (${variantLabel}) - giá ${formatVND(detail.price || detail.product.price)}`
          : `Tôi cần tư vấn về ${detail.product.name} (${formatVND(detail.price || detail.product.price)})`;
        dispatchMessage(text, {
          ...detail.product,
          price: detail.price || detail.product.price,
        });
      }
    };
    window.addEventListener('phonehub:open-chat-with-product', handler);
    return () => window.removeEventListener('phonehub:open-chat-with-product', handler);
  }, [isAuthenticated, roomId, dispatchMessage]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  if (isAdmin) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    dispatchMessage(text);
  };

  const handleSendProductCard = (prod) => {
    if (!prod) return;
    setPickerOpen(false);
    dispatchMessage(
      `Tôi cần tư vấn thêm về ${prod.name} (${formatVND(prod.price)})`,
      prod
    );
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="relative group flex items-center gap-2.5 pl-4 pr-5 py-3.5 rounded-full bg-gradient-to-r from-[#2563EB] to-indigo-600 hover:brightness-110 text-white shadow-xl shadow-blue-600/30 transition-all hover:-translate-y-0.5"
          aria-label="Mở chat tư vấn"
        >
          {unreadCount > 0 && (
            <span className="absolute -top-2 -right-1.5 flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
              <span className="relative min-w-[24px] h-[24px] px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-extrabold flex items-center justify-center ring-2 ring-white shadow-lg">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            </span>
          )}

          <span className="relative flex">
            <MessageCircle className="w-5 h-5" />
            {unreadCount > 0 ? (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-white animate-pulse" />
            ) : (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-blue-600" />
            )}
          </span>
          <span className="text-sm font-extrabold hidden sm:inline">
            {unreadCount > 0 ? `Tin nhắn mới (${unreadCount})` : 'Chat tư vấn'}
          </span>
        </button>
      ) : (
        <div className="w-[calc(100vw-2.5rem)] sm:w-96 h-[540px] max-h-[84vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-fade-in-up">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold leading-tight">Tư vấn PhoneHub</p>
                <p className="text-[11px] text-blue-100 flex items-center gap-1 mt-0.5">
                  {!isAuthenticated ? (
                    <>
                      <Lock className="w-3 h-3 text-amber-200" /> Yêu cầu đăng nhập
                    </>
                  ) : connected ? (
                    <>
                      <Wifi className="w-3 h-3 text-emerald-300" /> Trực tuyến (WebSocket)
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-amber-200" /> Kết nối dự phòng
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-xl hover:bg-white/15 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="flex-1 flex flex-col items-center justify-center p-7 text-center bg-slate-50/70 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center shadow-sm">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-900">
                  Đăng nhập để chat với tư vấn viên
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Vui lòng đăng nhập tài khoản PhoneHub để nhắn tin trực tiếp, gửi thông tin sản phẩm cần hỏi và nhận thông báo phản hồi ngay lập tức.
                </p>
              </div>
              <div className="w-full space-y-2.5 pt-2">
                <Link
                  to="/login"
                  state={{ from: location }}
                  onClick={() => setOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 hover:brightness-105 text-white text-sm font-extrabold shadow-md shadow-blue-500/20"
                >
                  <LogIn className="w-4 h-4" />
                  Đăng nhập ngay
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="block w-full py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-colors"
                >
                  Chưa có tài khoản? Đăng ký miễn phí
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70">
                {messages.length === 0 && (
                  <div className="text-center py-8 px-4 space-y-2">
                    <p className="text-sm font-bold text-slate-800">
                      Xin chào {user?.fullName}!
                    </p>
                    <p className="text-xs text-slate-500">
                      Nhấn biểu tượng gói hàng bên dưới để chọn &amp; gửi thông tin điện thoại/phụ kiện bạn muốn được tư vấn nhé.
                    </p>
                  </div>
                )}

                {messages.map((m) => {
                  const isMe = m.senderRole !== 'ADMIN';
                  return (
                    <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <span className="text-[10px] font-semibold text-slate-400 mb-0.5 px-1">
                        {isMe ? 'Bạn' : m.senderName || 'PhoneHub'}
                      </span>
                      <div
                        className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                          isMe
                            ? 'bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white rounded-br-sm'
                            : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        {m.productId && (
                          <Link
                            to={`/products/${m.productId}`}
                            className={`mb-2 p-2 rounded-xl flex items-center gap-2.5 ${
                              isMe ? 'bg-white/15 hover:bg-white/25' : 'bg-slate-50 hover:bg-blue-50'
                            } transition-colors`}
                          >
                            <div className="w-10 h-10 rounded-lg bg-white p-1 shrink-0 overflow-hidden">
                              <ProductImage
                                src={m.productThumbnail}
                                alt={m.productName}
                                iconClassName="w-4 h-4 text-slate-300"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold truncate">{m.productName}</p>
                              <p
                                className={`text-[11px] font-bold ${
                                  isMe ? 'text-amber-200' : 'text-[#EF4444]'
                                }`}
                              >
                                {formatVND(m.productPrice)}
                              </p>
                            </div>
                          </Link>
                        )}
                        <p className="leading-snug whitespace-pre-wrap">{m.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* Inline Product Picker Popover */}
              {pickerOpen && (
                <div className="border-t border-slate-200 bg-white max-h-60 flex flex-col">
                  <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      placeholder="Tìm điện thoại, phụ kiện để gửi..."
                      className="flex-1 text-xs outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setPickerOpen(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                    {pickerLoading ? (
                      <p className="p-4 text-center text-xs text-slate-400">Đang tìm sản phẩm...</p>
                    ) : pickerResults.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-400">
                        Không tìm thấy sản phẩm phù hợp
                      </p>
                    ) : (
                      pickerResults.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handleSendProductCard(prod)}
                          className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-blue-50/70 transition-colors"
                        >
                          <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200/70 p-0.5 shrink-0 overflow-hidden">
                            <ProductImage
                              src={prod.thumbnail}
                              alt={prod.name}
                              iconClassName="w-4 h-4 text-slate-300"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 truncate">{prod.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] font-bold text-[#EF4444]">
                                {formatVND(prod.price)}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {CATEGORY_MAP[prod.category]?.shortLabel || 'Điện thoại'}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-[#2563EB] shrink-0">
                            Gửi →
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Quick-attach currently viewed product */}
              {viewingProduct && !pickerOpen && (
                <div className="px-3 py-2 bg-blue-50/90 border-t border-blue-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span className="text-xs font-bold text-slate-700 truncate">
                      Đang xem: {viewingProduct.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendProductCard(viewingProduct)}
                    className="px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-bold shrink-0"
                  >
                    Gửi thẻ SP
                  </button>
                </div>
              )}

              {/* Input + Product Picker Trigger */}
              <form
                onSubmit={handleSubmit}
                className="p-3 bg-white border-t border-slate-100 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setPickerOpen((v) => !v)}
                  title="Chọn sản phẩm gửi vào chat"
                  className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                    pickerOpen
                      ? 'bg-blue-50 border-blue-300 text-[#2563EB]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-[#2563EB]'
                  }`}
                >
                  <PackagePlus className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Nhập tin nhắn tư vấn..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-[#2563EB] text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="p-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white transition-colors shrink-0"
                  aria-label="Gửi tin nhắn"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
