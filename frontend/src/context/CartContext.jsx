import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const LEGACY_CART_KEY = 'phonehub_cart_v1';
const LEGACY_ACCESSORIES_KEY = 'phonehub_cart_accessories_v1';
const FREE_SHIPPING_THRESHOLD = 5000000;
const STANDARD_SHIPPING_FEE = 30000;

function makeItemKey(productId, color, storage) {
  return `${productId}__${color || 'default'}__${storage || 'default'}`;
}

function getStorageKeys(ownerKey) {
  return {
    itemsKey: `phonehub_cart_${ownerKey}`,
    accessoriesKey: `phonehub_cart_accessories_${ownerKey}`,
  };
}

function readJsonArray(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const ownerKey = user?.id ? `user_${user.id}` : 'guest';

  // Dọn dữ liệu giỏ hàng dùng chung kiểu cũ để tránh dính sang tài khoản khác / khách vãng lai
  useEffect(() => {
    localStorage.removeItem(LEGACY_CART_KEY);
    localStorage.removeItem(LEGACY_ACCESSORIES_KEY);
  }, []);

  const [items, setItems] = useState(() => {
    const { itemsKey } = getStorageKeys(ownerKey);
    return readJsonArray(itemsKey);
  });

  const [accessories, setAccessories] = useState(() => {
    const { accessoriesKey } = getStorageKeys(ownerKey);
    return readJsonArray(accessoriesKey);
  });

  // Track ownerKey hiện tại của state để không bao giờ ghi đè nhầm giỏ của user cũ sang user mới
  const loadedOwnerRef = useRef(ownerKey);

  // Khi đăng nhập, đăng xuất hoặc đổi tài khoản -> nạp đúng giỏ hàng riêng của đối tượng đó
  useEffect(() => {
    if (authLoading) return;
    if (loadedOwnerRef.current !== ownerKey) {
      const { itemsKey, accessoriesKey } = getStorageKeys(ownerKey);
      loadedOwnerRef.current = ownerKey;
      setItems(readJsonArray(itemsKey));
      setAccessories(readJsonArray(accessoriesKey));
    }
  }, [ownerKey, authLoading]);

  // Chỉ lưu vào localStorage khi state đã đồng bộ đúng ownerKey
  useEffect(() => {
    if (authLoading || loadedOwnerRef.current !== ownerKey) return;
    const { itemsKey, accessoriesKey } = getStorageKeys(ownerKey);
    localStorage.setItem(itemsKey, JSON.stringify(items));
    localStorage.setItem(accessoriesKey, JSON.stringify(accessories));
  }, [items, accessories, ownerKey, authLoading]);

  const addToCart = (product, options = {}) => {
    const defaultVariant = product.variants?.[0];
    const color = options.color ?? defaultVariant?.color ?? 'Tiêu chuẩn';
    const colorHex = options.colorHex ?? defaultVariant?.colorHex ?? '#1E293B';
    const storage = options.storage ?? defaultVariant?.storage ?? product.storage ?? '256GB';
    const price = Number(options.price ?? defaultVariant?.price ?? product.price);
    const originalPrice = Number(
      options.originalPrice ?? defaultVariant?.originalPrice ?? product.originalPrice ?? price
    );
    const maxStock = Number(options.stock ?? defaultVariant?.stock ?? product.stock ?? 99);
    const quantity = Math.max(1, Number(options.quantity ?? 1));
    const key = makeItemKey(product.id, color, storage);

    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key
            ? { ...i, quantity: Math.min(maxStock, i.quantity + quantity), price, originalPrice }
            : i
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          brand: product.brand,
          thumbnail: product.thumbnail,
          color,
          colorHex,
          storage,
          price,
          originalPrice,
          maxStock,
          quantity: Math.min(maxStock, quantity),
        },
      ];
    });
  };

  const addAccessories = (accList = []) => {
    if (!accList.length) return;
    setAccessories((prev) => {
      const map = new Map(prev.map((a) => [a.id, a]));
      accList.forEach((a) => map.set(a.id, a));
      return Array.from(map.values());
    });
  };

  const removeAccessory = (accessoryId) => {
    setAccessories((prev) => prev.filter((a) => a.id !== accessoryId));
  };

  const updateQuantity = (key, nextQty) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const clamped = Math.max(0, Math.min(item.maxStock || 99, nextQty));
          return { ...item, quantity: clamped };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (key) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  };

  const clearCart = () => {
    setItems([]);
    setAccessories([]);
  };

  const summary = useMemo(() => {
    const phoneCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const cartCount = phoneCount + accessories.length;
    const phoneSubtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const accessoryTotal = accessories.reduce((sum, a) => sum + Number(a.comboPrice || 0), 0);
    const accessorySavings = accessories.reduce((sum, a) => sum + Number(a.savings || 0), 0);
    const subtotal = phoneSubtotal + accessoryTotal;
    const totalSavings =
      items.reduce(
        (sum, i) => sum + Math.max(0, (i.originalPrice || i.price) - i.price) * i.quantity,
        0
      ) + accessorySavings;
    const shippingFee =
      subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
    const total = subtotal + shippingFee;
    return {
      cartCount,
      subtotal,
      accessoryTotal,
      accessorySavings,
      totalSavings,
      shippingFee,
      total,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    };
  }, [items, accessories]);

  return (
    <CartContext.Provider
      value={{
        items,
        accessories,
        ...summary,
        addToCart,
        addAccessories,
        removeAccessory,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
