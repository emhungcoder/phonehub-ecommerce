import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from './AuthContext';

const FALLBACK_VALUE = {
  wishlistIds: new Set(),
  wishlistCount: 0,
  isWishlisted: () => false,
  toggleWishlist: async () => ({ wishlisted: false, requiresLogin: true }),
  refreshWishlist: async () => {},
};

const WishlistContext = createContext(FALLBACK_VALUE);

export function WishlistProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [ids, setIds] = useState([]);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated || !user?.id) {
      setIds([]);
      return;
    }
    try {
      const res = await axiosClient.get('/wishlist/ids');
      setIds(Array.isArray(res.data) ? res.data : []);
    } catch {
      setIds([]);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  const wishlistIds = useMemo(() => new Set(ids), [ids]);

  const isWishlisted = useCallback(
    (productId) => wishlistIds.has(Number(productId)),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      if (!isAuthenticated) {
        return { wishlisted: false, requiresLogin: true };
      }
      const res = await axiosClient.post(`/wishlist/${productId}/toggle`);
      const wishlisted = Boolean(res.data?.wishlisted);
      setIds((prev) => {
        const numericId = Number(productId);
        if (wishlisted) {
          return prev.includes(numericId) ? prev : [numericId, ...prev];
        }
        return prev.filter((id) => id !== numericId);
      });
      return { wishlisted, requiresLogin: false };
    },
    [isAuthenticated]
  );

  const value = useMemo(
    () => ({
      wishlistIds,
      wishlistCount: ids.length,
      isWishlisted,
      toggleWishlist,
      refreshWishlist,
    }),
    [wishlistIds, ids.length, isWishlisted, toggleWishlist, refreshWishlist]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  return useContext(WishlistContext) || FALLBACK_VALUE;
}
