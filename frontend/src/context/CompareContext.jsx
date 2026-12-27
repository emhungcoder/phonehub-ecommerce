import { createContext, useContext, useEffect, useState } from 'react';

const CompareContext = createContext(null);
const STORAGE_KEY = 'phonehub_compare_v1';

const normalizeCategory = (product) => (product?.category || 'PHONE').toUpperCase();

export function CompareProvider({ children }) {
  const [compareItems, setCompareItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed)
        ? parsed.map((item) => ({ ...item, category: normalizeCategory(item) }))
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compareItems));
  }, [compareItems]);

  const activeCategory = compareItems.length > 0 ? normalizeCategory(compareItems[0]) : null;

  const isInCompare = (productId) => compareItems.some((p) => p.id === productId);

  const toggleCompare = (product) => {
    const exists = compareItems.some((p) => p.id === product.id);
    if (exists) {
      setCompareItems((prev) => prev.filter((p) => p.id !== product.id));
      return 'removed';
    }
    const nextCat = normalizeCategory(product);
    if (compareItems.length > 0 && nextCat !== normalizeCategory(compareItems[0])) {
      return 'mismatch';
    }
    if (compareItems.length >= 3) {
      return 'full';
    }
    setCompareItems((prev) => {
      if (prev.some((p) => p.id === product.id) || prev.length >= 3) {
        return prev;
      }
      if (prev.length > 0 && nextCat !== normalizeCategory(prev[0])) {
        return prev;
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          brand: product.brand,
          price: product.price,
          thumbnail: product.thumbnail,
          category: nextCat,
        },
      ];
    });
    return 'added';
  };

  const removeCompare = (productId) => {
    setCompareItems((prev) => prev.filter((p) => p.id !== productId));
  };

  const clearCompare = () => setCompareItems([]);

  const compareUrl =
    compareItems.length >= 2
      ? `/compare?ids=${compareItems.map((p) => p.id).join(',')}`
      : '/compare';

  return (
    <CompareContext.Provider
      value={{
        compareItems,
        compareCount: compareItems.length,
        activeCategory,
        compareUrl,
        isInCompare,
        toggleCompare,
        removeCompare,
        clearCompare,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used within CompareProvider');
  return ctx;
}
