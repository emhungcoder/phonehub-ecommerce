const MAX_RECENT = 8;

function getStorageKey(userKey = 'guest') {
  return `phonehub_recent_${userKey || 'guest'}`;
}

export function getRecentlyViewed(userKey = 'guest') {
  try {
    const raw = window.localStorage.getItem(getStorageKey(userKey));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(product, userKey = 'guest') {
  if (!product?.id) return [];
  const compact = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category || 'PHONE',
    price: product.price,
    originalPrice: product.originalPrice,
    discountPercent: product.discountPercent || 0,
    thumbnail: product.thumbnail,
    rating: product.rating || 4.8,
    reviewCount: product.reviewCount || 0,
    ram: product.ram,
    storage: product.storage,
    stock: product.stock ?? 10,
    variants: Array.isArray(product.variants) ? product.variants.slice(0, 4) : [],
  };
  const current = getRecentlyViewed(userKey).filter((item) => item.id !== product.id);
  const next = [compact, ...current].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(getStorageKey(userKey), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
