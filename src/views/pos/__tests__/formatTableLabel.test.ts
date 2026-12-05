import { describe, it, expect } from 'vitest';
import { formatTableLabel } from '../types';

describe('formatTableLabel', () => {
  it('prefixes a bare table number with the table word', () => {
    expect(formatTableLabel('3', 'Masa')).toBe('Masa 3');
    expect(formatTableLabel(12, 'Masa')).toBe('Masa 12');
  });

  it('keeps a full table name as given by the business', () => {
    expect(formatTableLabel('Masa 1', 'Masa')).toBe('Masa 1');
    expect(formatTableLabel('Teras-2', 'Masa')).toBe('Teras-2');
  });

  it('falls back to the table word when there is no number', () => {
    expect(formatTableLabel(undefined, 'Masa')).toBe('Masa');
  });
});
