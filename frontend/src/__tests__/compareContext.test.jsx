import { describe, it, expect, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { CompareProvider, useCompare } from '../context/CompareContext';

function CompareProbe({ onState }) {
  const cmp = useCompare();
  onState(cmp);
  return null;
}

describe('CompareContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('allows selecting up to 3 phones and builds /compare?ids= URL', () => {
    let latest = null;
    render(
      <CompareProvider>
        <CompareProbe onState={(c) => { latest = c; }} />
      </CompareProvider>
    );

    act(() => {
      latest.toggleCompare({ id: 1, name: 'iPhone 16 Pro Max', brand: 'Apple', category: 'PHONE', price: 32990000 });
      latest.toggleCompare({ id: 2, name: 'Galaxy S24 Ultra', brand: 'Samsung', category: 'PHONE', price: 27490000 });
      latest.toggleCompare({ id: 3, name: 'Xiaomi 14 Ultra', brand: 'Xiaomi', category: 'PHONE', price: 26990000 });
    });

    expect(latest.compareCount).toBe(3);
    expect(latest.activeCategory).toBe('PHONE');
    expect(latest.compareUrl).toBe('/compare?ids=1,2,3');

    // 4th phone should be rejected gracefully
    let status = '';
    act(() => {
      status = latest.toggleCompare({ id: 4, name: 'OPPO Find X7', brand: 'OPPO', category: 'PHONE', price: 24490000 });
    });
    expect(status).toBe('full');
    expect(latest.compareCount).toBe(3);
  });

  it('rejects mixing phones with accessories or different accessory categories', () => {
    let latest = null;
    render(
      <CompareProvider>
        <CompareProbe onState={(c) => { latest = c; }} />
      </CompareProvider>
    );

    // Start with a CHARGER
    act(() => {
      latest.toggleCompare({ id: 10, name: 'Anker 65W', brand: 'Anker', category: 'CHARGER', price: 990000 });
    });
    expect(latest.activeCategory).toBe('CHARGER');

    // Adding a PHONE must return mismatch
    let resPhone = '';
    act(() => {
      resPhone = latest.toggleCompare({ id: 1, name: 'iPhone 16 Pro Max', brand: 'Apple', category: 'PHONE', price: 32990000 });
    });
    expect(resPhone).toBe('mismatch');
    expect(latest.compareCount).toBe(1);

    // Adding a CASE (different accessory type) must return mismatch
    let resCase = '';
    act(() => {
      resCase = latest.toggleCompare({ id: 11, name: 'Ốp lưng Spigen', brand: 'Spigen', category: 'CASE', price: 790000 });
    });
    expect(resCase).toBe('mismatch');
    expect(latest.compareCount).toBe(1);

    // Adding another CHARGER succeeds
    let resCharger = '';
    act(() => {
      resCharger = latest.toggleCompare({ id: 12, name: 'Ugreen 100W', brand: 'Ugreen', category: 'CHARGER', price: 1290000 });
    });
    expect(resCharger).toBe('added');
    expect(latest.compareCount).toBe(2);
    expect(latest.compareUrl).toBe('/compare?ids=10,12');
  });
});
