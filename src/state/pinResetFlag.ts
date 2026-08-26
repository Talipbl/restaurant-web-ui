const STORAGE_KEY = '__pin_reset_pending';

export function markPinResetPending(): void {
  localStorage.setItem(STORAGE_KEY, '1');
}

export function isPinResetPending(): boolean {
  return localStorage.getItem(STORAGE_KEY) === '1';
}

export function clearPinResetPending(): void {
  localStorage.removeItem(STORAGE_KEY);
}
