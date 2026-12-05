import { useEffect, useRef } from 'react';

export interface UseBarcodeScannerOptions {
  onScan: (barcode: string) => void | Promise<void>;
  enabled?: boolean;
  maxIntervalMs?: number;
  minChars?: number;
}

/**
 * Checks if the currently focused element is an interactive text input.
 * When a cashier is actively typing in a search box, notes, or form field,
 * the global scanner listener must remain idle to avoid intercepting characters.
 */
export function isTextInputFocused(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.activeElement;
  if (!active) return false;

  const tag = active.tagName.toLowerCase();
  if (tag === 'textarea' || tag === 'select') {
    return true;
  }
  if (tag === 'input') {
    const type = (active as HTMLInputElement).type?.toLowerCase() || 'text';
    const nonTextInputs = ['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'image', 'range', 'color'];
    return !nonTextInputs.includes(type);
  }
  if (active.hasAttribute('contenteditable')) {
    const ce = active.getAttribute('contenteditable');
    return ce === '' || ce === 'true';
  }

  return false;
}

/**
 * Listens for hardware USB barcode scanners operating in keyboard-wedge mode.
 * Scanners stream characters rapidly (< 50ms intervals) and terminate with Enter.
 */
export function useBarcodeScanner({
  onScan,
  enabled = true,
  maxIntervalMs = 50,
  minChars = 6,
}: UseBarcodeScannerOptions) {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const bufferRef = useRef<string>('');
  const lastTimeRef = useRef<number>(0);
  const isScanningRef = useRef<boolean>(false);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Odak kuralı: Metin girişi odaktayken dinleyici tamamen pasiftir.
      if (isTextInputFocused()) {
        bufferRef.current = '';
        return;
      }

      // Modifier tuş kombinasyonlarını (Ctrl+C, Alt+Tab vb.) atla
      if (e.ctrlKey || e.altKey || e.metaKey) {
        return;
      }

      const now = Date.now();
      const elapsed = now - lastTimeRef.current;
      lastTimeRef.current = now;

      // 2. Enter sonlandırıcı
      if (e.key === 'Enter') {
        const bufferedText = bufferRef.current.trim();
        bufferRef.current = '';

        if (bufferedText.length >= minChars) {
          e.preventDefault();
          e.stopPropagation();

          // Double-submit guard: eşzamanlı çift istek gitmesini engelle
          if (isScanningRef.current) return;
          isScanningRef.current = true;

          try {
            const result = onScanRef.current(bufferedText);
            if (result && typeof (result as Promise<void>).finally === 'function') {
              (result as Promise<void>).finally(() => {
                isScanningRef.current = false;
              });
            } else {
              isScanningRef.current = false;
            }
          } catch (err) {
            isScanningRef.current = false;
            throw err;
          }
        }
        return;
      }

      // 3. Tek basılabilir karakterler
      if (e.key.length === 1) {
        // İki tuş arasındaki süre eşiği aşıyorsa bu normal insan yazımıdır; tamponu sıfırla
        if (elapsed > maxIntervalMs) {
          bufferRef.current = e.key;
        } else {
          bufferRef.current += e.key;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled, maxIntervalMs, minChars]);
}

export default useBarcodeScanner;
