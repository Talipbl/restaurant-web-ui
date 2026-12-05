import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBarcodeScanner } from '../useBarcodeScanner';

describe('useBarcodeScanner Hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function simulateScan(barcode: string, intervalMs: number = 20) {
    for (const char of barcode) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
      vi.advanceTimersByTime(intervalMs);
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  }

  it('triggers onScan with rapid keystroke stream and Enter terminator', () => {
    const onScan = vi.fn();
    renderHook(() =>
      useBarcodeScanner({
        onScan,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    act(() => {
      simulateScan('8690123456789', 15);
    });

    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScan).toHaveBeenCalledWith('8690123456789');
  });

  it('ignores slow human typing (interval > maxIntervalMs)', () => {
    const onScan = vi.fn();
    renderHook(() =>
      useBarcodeScanner({
        onScan,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    act(() => {
      simulateScan('8690123456789', 120); // 120ms between keys is human typing
    });

    expect(onScan).not.toHaveBeenCalled();
  });

  it('ignores input shorter than minChars', () => {
    const onScan = vi.fn();
    renderHook(() =>
      useBarcodeScanner({
        onScan,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    act(() => {
      simulateScan('123', 15);
    });

    expect(onScan).not.toHaveBeenCalled();
  });

  it('does not capture when user is focused on an input element', () => {
    const input = document.createElement('input');
    input.type = 'text';
    document.body.appendChild(input);
    input.focus();

    const onScan = vi.fn();
    renderHook(() =>
      useBarcodeScanner({
        onScan,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    act(() => {
      simulateScan('8690123456789', 15);
    });

    expect(onScan).not.toHaveBeenCalled();

    document.body.removeChild(input);
  });

  it('does not capture when user is focused on a textarea', () => {
    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    textarea.focus();

    const onScan = vi.fn();
    renderHook(() =>
      useBarcodeScanner({
        onScan,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    act(() => {
      simulateScan('8690123456789', 15);
    });

    expect(onScan).not.toHaveBeenCalled();

    document.body.removeChild(textarea);
  });

  it('does not trigger onScan when enabled is false', () => {
    const onScan = vi.fn();
    renderHook(() =>
      useBarcodeScanner({
        onScan,
        enabled: false,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    act(() => {
      simulateScan('8690123456789', 15);
    });

    expect(onScan).not.toHaveBeenCalled();
  });

  it('guards against double-submission while previous scan is in-flight', async () => {
    let resolveScan: () => void;
    const onScan = vi.fn().mockImplementation(() => {
      return new Promise<void>((resolve) => {
        resolveScan = resolve;
      });
    });

    renderHook(() =>
      useBarcodeScanner({
        onScan,
        maxIntervalMs: 50,
        minChars: 6,
      })
    );

    // First scan
    act(() => {
      simulateScan('8690123456789', 15);
    });
    expect(onScan).toHaveBeenCalledTimes(1);

    // Second scan while first is still pending
    act(() => {
      simulateScan('8690123456789', 15);
    });
    expect(onScan).toHaveBeenCalledTimes(1); // Ignored due to guard

    // Resolve first scan
    await act(async () => {
      resolveScan!();
    });

    // Third scan after resolution
    act(() => {
      simulateScan('8690123456789', 15);
    });
    expect(onScan).toHaveBeenCalledTimes(2); // Accepted
  });
});
