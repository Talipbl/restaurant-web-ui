import { useSyncExternalStore } from 'react';

/**
 * Oturum kilidi durumunu tutan hafif, harici durum deposu.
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
