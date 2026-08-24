/**
 * bkz. REST-233 - "PIN'imi unuttum" akışı. Tam giriş (kullanıcı adı+parola), OIDC yönlendirmesiyle
 * TARAYICI SEKMESİNİ TAMAMEN TERK EDER - React state hayatta kalmaz. localStorage, bu round-trip
 * boyunca "kullanıcı PIN sıfırlama akışındaydı" bilgisini taşıyan tek güvenilir mekanizma.
 */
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
