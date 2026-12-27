import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import axiosClient from '../api/axiosClient';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { BACKEND_ORIGIN, ORDER_STATUS_MAP } from '../utils/format';
import { playMessagePing } from '../utils/sound';

const MAX_NOTIFICATIONS = 15;

const FALLBACK_VALUE = {
  notifications: [],
  unreadCount: 0,
  markAllAsRead: () => {},
  clearNotifications: () => {},
};

const OrderNotificationContext = createContext(FALLBACK_VALUE);

function safeReadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota / restricted browser errors
  }
}

export function OrderNotificationProvider({ children }) {
  const { user, token, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const [notifications, setNotifications] = useState([]);
  const locationPathRef = useRef(location.pathname);
  const toastRef = useRef(toast);
  const catchupDoneForUserRef = useRef(null);
  const seenKeysRef = useRef(new Set());

  useEffect(() => {
    locationPathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const userId = isAuthenticated && user?.id && !isAdmin ? user.id : null;
  const notifStorageKey = userId ? `phonehub_order_notifs_${userId}` : null;
  const snapshotStorageKey = userId ? `phonehub_order_snapshot_${userId}` : null;

  const persistNotifications = useCallback(
    (next) => {
      const trimmed = next.slice(0, MAX_NOTIFICATIONS);
      if (notifStorageKey) {
        safeWriteJson(notifStorageKey, trimmed);
      }
      return trimmed;
    },
    [notifStorageKey]
  );

  // Load stored notifications whenever user changes
  useEffect(() => {
    seenKeysRef.current.clear();
    if (!userId || !notifStorageKey) {
      setNotifications([]);
      catchupDoneForUserRef.current = null;
      return;
    }
    const stored = safeReadJson(notifStorageKey, []);
    setNotifications(Array.isArray(stored) ? stored : []);
  }, [userId, notifStorageKey]);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => {
      if (!prev.some((n) => !n.read)) return prev;
      return persistNotifications(prev.map((n) => ({ ...n, read: true })));
    });
  }, [persistNotifications]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    if (notifStorageKey) {
      safeWriteJson(notifStorageKey, []);
    }
  }, [notifStorageKey]);

  // Offline catch-up: compare current orders against last saved snapshot
  useEffect(() => {
    if (!userId || !snapshotStorageKey || !notifStorageKey) return;
    if (catchupDoneForUserRef.current === userId) return;
    catchupDoneForUserRef.current = userId;

    let active = true;
    const checkOfflineChanges = async () => {
      try {
        const res = await axiosClient.get('/orders/my');
        if (!active) return;
        const orders = Array.isArray(res.data) ? res.data : [];
        const prevSnapshot = safeReadJson(snapshotStorageKey, null);
        const nextSnapshot = {};
        const detectedChanges = [];

        orders.forEach((o) => {
          nextSnapshot[o.id] = {
            status: o.status,
            refundStatus: o.refundStatus || 'NONE',
            orderCode: o.orderCode,
          };

          if (prevSnapshot && prevSnapshot[o.id]) {
            const old = prevSnapshot[o.id];
            const statusChanged = old.status !== o.status;
            const refundChanged = (old.refundStatus || 'NONE') !== (o.refundStatus || 'NONE');
            if (statusChanged || refundChanged) {
              const statusLabel = ORDER_STATUS_MAP[o.status]?.label || o.status;
              let title = `Đơn #${o.orderCode} cập nhật: ${statusLabel}`;
              let message = `Trạng thái đơn hàng đã chuyển sang "${statusLabel}".`;
              let eventType = 'ORDER_STATUS_UPDATED';

              if (refundChanged && o.refundStatus === 'REFUNDED') {
                eventType = 'ORDER_REFUNDED';
                title = `Đơn #${o.orderCode} đã hoàn tiền`;
                message = o.refundTransactionCode
                  ? `Mã giao dịch hoàn tiền: ${o.refundTransactionCode}`
                  : 'Giao dịch hoàn tiền đã hoàn tất.';
              } else if (statusChanged && o.status === 'CANCELLED') {
                eventType = 'ORDER_CANCELLED';
                title = `Đơn #${o.orderCode} đã bị hủy`;
                message = o.cancelReason
                  ? `Lý do: ${o.cancelReason}`
                  : 'Đơn hàng đã chuyển sang trạng thái Đã hủy.';
              }

              detectedChanges.push({
                id: `${o.id}-${eventType}-${o.status}-${o.refundStatus || 'NONE'}-${Date.now()}`,
                eventType,
                orderId: o.id,
                orderCode: o.orderCode,
                status: o.status,
                refundStatus: o.refundStatus || 'NONE',
                title,
                message,
                timestamp: new Date().toISOString(),
                read: locationPathRef.current === '/orders',
              });
            }
          }
        });

        safeWriteJson(snapshotStorageKey, nextSnapshot);

        if (detectedChanges.length > 0) {
          setNotifications((prev) => persistNotifications([...detectedChanges, ...prev]));
          playMessagePing();
          toastRef.current.info(
            `Bạn có ${detectedChanges.length} cập nhật mới về đơn hàng!`
          );
        }
      } catch {
        // ignore network error during catch-up
      }
    };

    checkOfflineChanges();
    return () => {
      active = false;
    };
  }, [userId, snapshotStorageKey, notifStorageKey, persistNotifications]);

  // Real-time WebSocket subscription on /topic/orders/user-{userId}
  useEffect(() => {
    if (!userId || !token || !snapshotStorageKey) return;

    let active = true;
    const client = new Client({
      webSocketFactory: () => new SockJS(`${BACKEND_ORIGIN}/ws`),
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 4000,
      onConnect: () => {
        if (!active) return;
        client.subscribe(`/topic/orders/user-${userId}`, (frame) => {
          try {
            const evt = JSON.parse(frame.body);
            const dedupKey = `${evt.orderId}-${evt.eventType}-${evt.status}-${evt.refundStatus}-${evt.timestamp}`;
            if (seenKeysRef.current.has(dedupKey)) return;
            seenKeysRef.current.add(dedupKey);

            // Keep local snapshot in sync so next login won't re-alert the same change
            const snapshot = safeReadJson(snapshotStorageKey, {}) || {};
            if (evt.orderId) {
              snapshot[evt.orderId] = {
                status: evt.status,
                refundStatus: evt.refundStatus || 'NONE',
                orderCode: evt.orderCode,
              };
              safeWriteJson(snapshotStorageKey, snapshot);
            }

            playMessagePing();

            const toastText = evt.message ? `${evt.title} — ${evt.message}` : evt.title;
            if (evt.eventType === 'ORDER_REFUNDED' || evt.status === 'COMPLETED') {
              toastRef.current.success(toastText);
            } else if (evt.eventType === 'ORDER_CANCELLED' || evt.status === 'CANCELLED') {
              toastRef.current.error(toastText);
            } else {
              toastRef.current.info(toastText);
            }

            const entry = {
              id: dedupKey,
              eventType: evt.eventType,
              orderId: evt.orderId,
              orderCode: evt.orderCode,
              status: evt.status,
              refundStatus: evt.refundStatus || 'NONE',
              title: evt.title,
              message: evt.message,
              timestamp: evt.timestamp || new Date().toISOString(),
              read: locationPathRef.current === '/orders',
            };
            setNotifications((prev) => persistNotifications([entry, ...prev]));

            window.dispatchEvent(
              new CustomEvent('phonehub:user-order-updated', { detail: evt })
            );
          } catch {
            // ignore malformed frame
          }
        });
      },
    });

    client.activate();
    return () => {
      active = false;
      client.deactivate();
    };
  }, [userId, token, snapshotStorageKey, persistNotifications]);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, n) => acc + (n.read ? 0 : 1), 0),
    [notifications]
  );

  const value = useMemo(
    () => ({ notifications, unreadCount, markAllAsRead, clearNotifications }),
    [notifications, unreadCount, markAllAsRead, clearNotifications]
  );

  return (
    <OrderNotificationContext.Provider value={value}>
      {children}
    </OrderNotificationContext.Provider>
  );
}

export function useOrderNotifications() {
  return useContext(OrderNotificationContext) || FALLBACK_VALUE;
}
