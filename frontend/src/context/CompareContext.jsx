import { createContext, useContext, useEffect, useState } from 'react';

const CompareContext = createContext(null);
const STORAGE_KEY = 'phonehub_compare_v1';

export function CompareProvider({ children }) {
  const [compareItems, setCompareItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compareItems));
  }, [compareItems]);

  const isInCompare = (productId) => compareItems.some((p) => p.id === productId);

  const toggleCompare = (product) => {
    const exists = compareItems.some((p) => p.id === product.id);
    if (exists) {
      setCompareItems((prev) => prev.filter((p) => p.id !== product.id));
      return 'removed';
    }
    if (compareItems.length >= 3) {
      return 'full';
    }
    setCompareItems((prev) => {
      if (prev.some((p) => p.id === product.id) || prev.length >= 3) {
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
