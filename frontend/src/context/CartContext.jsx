import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'phonehub_cart_v1';
const FREE_SHIPPING_THRESHOLD = 5000000;
const STANDARD_SHIPPING_FEE = 30000;

function makeItemKey(productId, color, storage) {
  return `${productId}__${color || 'default'}__${storage || 'default'}`;
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addToCart = (product, options = {}) => {
    const defaultVariant = product.variants?.[0];
    const color = options.color ?? defaultVariant?.color ?? 'Tiêu chuẩn';
    const colorHex = options.colorHex ?? defaultVariant?.colorHex ?? '#1E293B';
    const storage = options.storage ?? defaultVariant?.storage ?? product.storage ?? '256GB';
    const price = Number(options.price ?? defaultVariant?.price ?? product.price);
    const originalPrice = Number(options.originalPrice ?? defaultVariant?.originalPrice ?? product.originalPrice ?? price);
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

  const clearCart = () => setItems([]);

  const summary = useMemo(() => {
    const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const totalSavings = items.reduce(
      (sum, i) => sum + Math.max(0, (i.originalPrice || i.price) - i.price) * i.quantity,
      0
    );
    const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
    const total = subtotal + shippingFee;
    return {
      cartCount,
      subtotal,
      totalSavings,
      shippingFee,
      total,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        ...summary,
        addToCart,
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
