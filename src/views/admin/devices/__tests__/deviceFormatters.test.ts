import { describe, it, expect } from 'vitest';
import { formatRelativeAge } from '../utils/deviceFormatters';

describe('deviceFormatters - formatRelativeAge (FED-179)', () => {
  const mockL = (_key: string, fallback: string, ...args: any[]) => {
    let result = fallback;
    args.forEach((arg, index) => {
      result = result.replace(`{${index}}`, String(arg));
    });
    return result;
  };

  it('returns default for null or undefined date', () => {
    expect(formatRelativeAge(null, mockL)).toEqual({
      text: '—',
      isStale: false,
      diffMinutes: 0,
    });
    expect(formatRelativeAge(undefined, mockL)).toEqual({
      text: '—',
      isStale: false,
      diffMinutes: 0,
    });
  });

  it('formats recent timestamp as just now (< 60s)', () => {
    const recent = new Date(Date.now() - 30 * 1000).toISOString();
    const result = formatRelativeAge(recent, mockL);
    expect(result.text).toBe('Az önce');
    expect(result.isStale).toBe(false);
  });

  it('formats minutes ago (< 60m)', () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const result = formatRelativeAge(fiveMinutesAgo, mockL);
    expect(result.text).toBe('5 dakika önce');
    expect(result.isStale).toBe(false);
  });

  it('marks data as stale when >= 10 minutes ago (ADR freshness rule)', () => {
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const result = formatRelativeAge(fifteenMinutesAgo, mockL);
    expect(result.text).toBe('15 dakika önce');
    expect(result.isStale).toBe(true);
  });

  it('formats hours ago and marks stale when >= 60 minutes', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    const result = formatRelativeAge(twoHoursAgo, mockL);
    expect(result.text).toBe('2 saat önce');
    expect(result.isStale).toBe(true);
  });
});
