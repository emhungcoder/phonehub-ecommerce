import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { MessageSquare, Send, Wifi, WifiOff, User } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import ProductImage from '../../components/ProductImage';
import { BACKEND_ORIGIN, formatDateTime, formatVND } from '../../utils/format';

export default function AdminChatPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState('');
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [connected, setConnected] = useState(false);

  const clientRef = useRef(null);
  const activeRoomRef = useRef('');
  const endRef = useRef(null);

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

  useEffect(() => {
    loadRooms();

    const client = new Client({
      webSocketFactory: () => new SockJS(`${BACKEND_ORIGIN}/ws`),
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
  }, []);

  useEffect(() => {
    if (!activeRoomId) return;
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
  }, [activeRoomId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendReply = async (e) => {
    e.preventDefault();
    const text = reply.trim();
    if (!text || !activeRoomId) return;
    setReply('');

    const payload = {
      roomId: activeRoomId,
      senderId: user?.id || null,
      senderName: user?.fullName || 'PhoneHub Admin',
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Hỗ trợ khách hàng Real-time</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Trả lời tin nhắn khách hàng tức thì qua WebSocket (STOMP/SockJS)
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
            connected
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}
        >
          {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {connected ? 'WebSocket đang kết nối' : 'Đang kết nối lại...'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden h-[620px]">
        {/* Left: Rooms */}
        <div className="lg:col-span-4 border-r border-slate-100 flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/70">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Hội thoại ({rooms.length})
            </p>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {rooms.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Chưa có cuộc hội thoại nào từ khách hàng
              </div>
            ) : (
              rooms.map((room) => (
                <button
                  key={room.roomId}
                  type="button"
                  onClick={() => setActiveRoomId(room.roomId)}
                  className={`w-full px-4 py-3.5 text-left transition-colors flex items-start gap-3 ${
                    activeRoomId === room.roomId ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="relative w-10 h-10 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                    {room.unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#EF4444] ring-2 ring-white animate-pulse" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {room.customerName}
                      </p>
                      {room.unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold">
                          {room.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{room.lastMessage}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {formatDateTime(room.lastMessageAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right: Chat Thread */}
        <div className="lg:col-span-8 flex flex-col overflow-hidden">
          {!activeRoomId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2">
              <MessageSquare className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-semibold">Chọn một hội thoại bên trái để bắt đầu trả lời</p>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                <p className="text-sm font-extrabold text-slate-900">
                  Phòng: {rooms.find((r) => r.roomId === activeRoomId)?.customerName || activeRoomId}
                </p>
                <span className="text-xs text-slate-400 font-mono">{activeRoomId}</span>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40">
                {messages.map((m) => {
                  const isAdminMsg = m.senderRole === 'ADMIN';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] font-semibold text-slate-400 mb-0.5 px-1">
                        {m.senderName} • {formatDateTime(m.createdAt)}
                      </span>
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                          isAdminMsg
                            ? 'bg-[#2563EB] text-white rounded-br-sm'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        {m.productId && (
                          <Link
                            to={`/products/${m.productId}`}
                            target="_blank"
                            className="mb-2 p-2 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2.5 text-slate-800 hover:bg-blue-50"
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
                              <p className="text-[11px] font-bold text-[#EF4444]">
                                {formatVND(m.productPrice)}
                              </p>
                            </div>
                          </Link>
                        )}
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-4 border-t border-slate-100 bg-white flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Nhập câu trả lời tới khách hàng..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-[#2563EB] text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={!reply.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-sm font-bold"
                >
                  <Send className="w-4 h-4" />
                  Gửi
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
