import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { CartProvider, useCart } from '../context/CartContext';

let mockAuthState = { user: null, loading: false };

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

function CartProbe({ onState }) {
  const cart = useCart();
  onState(cart);
  return null;
}

describe('CartContext per-account and guest isolation', () => {
  beforeEach(() => {
    localStorage.clear();
    mockAuthState = { user: null, loading: false };
  });

  it('isolates cart items between User A, Guest, and User B, and wipes legacy shared keys', () => {
    localStorage.setItem('phonehub_cart_v1', JSON.stringify([{ key: 'old', quantity: 1 }]));

    let latestCart = null;
    mockAuthState = { user: { id: 10, fullName: 'User A' }, loading: false };

    const { rerender } = render(
      <CartProvider>
        <CartProbe onState={(c) => { latestCart = c; }} />
      </CartProvider>
    );

    // Legacy shared key must be wiped
    expect(localStorage.getItem('phonehub_cart_v1')).toBeNull();
    expect(latestCart.cartCount).toBe(0);

    // User A adds a phone
    act(() => {
      latestCart.addToCart({
        id: 1,
        name: 'iPhone 16 Pro Max',
        brand: 'Apple',
        price: 32990000,
        originalPrice: 34990000,
        stock: 10,
      });
    });
    expect(latestCart.cartCount).toBe(1);

    // User A logs out -> becomes Guest -> Guest cart MUST be empty!
    mockAuthState = { user: null, loading: false };
    rerender(
      <CartProvider>
        <CartProbe onState={(c) => { latestCart = c; }} />
      </CartProvider>
    );
    expect(latestCart.cartCount).toBe(0);
    expect(latestCart.items).toHaveLength(0);

    // User B logs in -> User B cart MUST be empty!
    mockAuthState = { user: { id: 20, fullName: 'User B' }, loading: false };
    rerender(
      <CartProvider>
        <CartProbe onState={(c) => { latestCart = c; }} />
      </CartProvider>
    );
    expect(latestCart.cartCount).toBe(0);

    // User A logs back in -> User A's own iPhone is restored cleanly!
    mockAuthState = { user: { id: 10, fullName: 'User A' }, loading: false };
    rerender(
      <CartProvider>
        <CartProbe onState={(c) => { latestCart = c; }} />
      </CartProvider>
    );
    expect(latestCart.cartCount).toBe(1);
    expect(latestCart.items[0].name).toBe('iPhone 16 Pro Max');
  });
});
