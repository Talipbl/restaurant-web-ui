import { useSyncExternalStore } from 'react';

/**
 * bkz. REST-231/232 - "oturum kilitli mi" bayrağı için minimal, React'ten bağımsız bir store.
 * Hem apiClient.ts (423 SESSION_LOCKED yakalandığında, saf bir modül - React bileşeni DEĞİL)
 * hem de React bileşenleri (useSessionLock hook'u ile) buna ihtiyaç duyuyor. Kilitlenince
 * SAYFA DEĞİŞTİRİLMEZ/YENİDEN YÜKLENMEZ (bkz. REST-232 - "kaldığı yere dönüyor, veri kaybolmuyor")
 * - yalnızca bu bayrak değişir, bir overlay bileşeni buna göre render olur/olmaz.
 */
type Listener = () => void;

let isLocked = false;
const listeners = new Set<Listener>();

export function getIsSessionLocked(): boolean {
  return isLocked;
}

export function setSessionLocked(value: boolean): void {
  if (isLocked === value) return;
  isLocked = value;
  listeners.forEach((listener) => listener());
}

export function subscribeSessionLock(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useIsSessionLocked(): boolean {
  return useSyncExternalStore(subscribeSessionLock, getIsSessionLocked);
}
