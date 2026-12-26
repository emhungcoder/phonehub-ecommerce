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
      latest.toggleCompare({ id: 1, name: 'iPhone 16 Pro Max', brand: 'Apple', price: 32990000 });
      latest.toggleCompare({ id: 2, name: 'Galaxy S24 Ultra', brand: 'Samsung', price: 27490000 });
      latest.toggleCompare({ id: 3, name: 'Xiaomi 14 Ultra', brand: 'Xiaomi', price: 26990000 });
    });

    expect(latest.compareCount).toBe(3);
    expect(latest.compareUrl).toBe('/compare?ids=1,2,3');

    // 4th phone should be rejected gracefully
    let status = '';
    act(() => {
      status = latest.toggleCompare({ id: 4, name: 'OPPO Find X7', brand: 'OPPO', price: 24490000 });
    });
    expect(status).toBe('full');
    expect(latest.compareCount).toBe(3);
  });
});
