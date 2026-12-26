import { describe, it, expect } from 'vitest';
import {
  formatVND,
  resolveImageUrl,
  BACKEND_ORIGIN,
  CATEGORY_MAP,
  ACCESSORY_CATEGORIES,
} from '../utils/format';

describe('format & image URL utilities', () => {
  it('formats VND currency properly', () => {
    expect(formatVND(32990000)).toBe('32.990.000₫');
    expect(formatVND(0)).toBe('0₫');
    expect(formatVND(null)).toBe('0₫');
  });

  it('resolves relative backend /uploads paths and preserves external URLs', () => {
    expect(resolveImageUrl('/uploads/products/test.webp')).toBe(
      `${BACKEND_ORIGIN}/uploads/products/test.webp`
    );
    expect(resolveImageUrl('https://cdn.example.com/phone.jpg')).toBe(
      'https://cdn.example.com/phone.jpg'
    );
    expect(resolveImageUrl('')).toBe('');
    expect(resolveImageUrl(null)).toBe('');
  });

  it('defines all expected accessory categories', () => {
    const keys = ACCESSORY_CATEGORIES.map((c) => c.key);
    expect(keys).toEqual(
      expect.arrayContaining(['CASE', 'CHARGER', 'CABLE', 'POWER_BANK', 'SCREEN_PROTECTOR', 'AUDIO'])
    );
    expect(CATEGORY_MAP.POWER_BANK.label).toBe('Pin dự phòng');
  });
});
