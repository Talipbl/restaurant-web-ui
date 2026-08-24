import React, { useCallback, useEffect, useState } from 'react';
import {
  ChefHat,
  Wifi,
  ChevronDown,
  Delete,
  Loader2,
  LogOut,
  ShieldAlert,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { sessionLockService } from '../../api/services';
import { logout, useAuthSnapshot } from '../../auth/authService';
import { useLocalization } from '../../context/AbpContext';
import { useTheme } from '../../context/ThemeContext';
import { setSessionLocked, useIsSessionLocked } from '../../state/sessionLockStore';
import { useNavigate } from '@tanstack/react-router';
import { cn } from '../../lib/utils';

interface LockViewProps {
  onUnlocked?: () => void;
  returnTo?: string;
}

export const LockView: React.FC<LockViewProps> = ({ onUnlocked, returnTo }) => {
  const { l } = useLocalization();
  const { user } = useAuthSnapshot();
  const { themeMode, effectiveTheme, cycleThemeMode } = useTheme();
  const navigate = useNavigate();
  const isSessionLocked = useIsSessionLocked();

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attemptsExceeded, setAttemptsExceeded] = useState(false);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const isDark = effectiveTheme === 'dark';

  // Display user details
  const userName =
    user?.profile?.name ||
    user?.profile?.preferred_username ||
    user?.profile?.email ||
    'Personel';
  const userRole =
    (user?.profile as any)?.role ||
    (user?.profile as any)?.roles?.[0] ||
    l('SeniorServer', 'Kıdemli Garson');
  const userInitial = userName.charAt(0).toUpperCase();

  // Live Digital Clock & Date
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
      );
      setCurrentDate(
        now.toLocaleDateString('tr-TR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleUnlock = useCallback(
    async (pinToValidate: string) => {
      if (pinToValidate.length !== 4 || isSubmitting) return;

      setIsSubmitting(true);
      setError(null);

      try {
        await sessionLockService.unlock(pinToValidate);
        setSessionLocked(false);
        if (onUnlocked) {
          onUnlocked();
        } else if (returnTo) {
          void navigate({ to: returnTo as any });
        } else {
          void navigate({ to: '/' });
        }
      } catch (err: any) {
        const errorData = err?.response?.data?.error?.data;
        if (err?.code === 'Shared:SessionLock:PinAttemptsExceeded') {
          setAttemptsExceeded(true);
        } else if (errorData?.RemainingAttempts !== undefined) {
          setRemainingAttempts(errorData.RemainingAttempts);
        }
        setError(err?.message || l('PinIncorrect', 'Hatalı PIN kodu. Tekrar deneyin.'));
        setPin('');
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, onUnlocked, returnTo, navigate, l]
  );

  // Keypad actions
  const handleAddDigit = (digit: string) => {
    if (pin.length >= 4 || isSubmitting || attemptsExceeded) return;
    const newPin = pin + digit;
    setPin(newPin);
    setError(null);
    if (newPin.length === 4) {
      void handleUnlock(newPin);
    }
  };

  const handleBackspace = () => {
    if (isSubmitting || attemptsExceeded) return;
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  };

  const handleClear = () => {
    if (isSubmitting || attemptsExceeded) return;
    setPin('');
    setError(null);
  };

  // Keyboard support (digits 0-9, Backspace, Esc, Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (attemptsExceeded || isSubmitting) return;

      if (e.key >= '0' && e.key <= '9') {
        handleAddDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, isSubmitting, attemptsExceeded]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-[9999] flex select-none font-sans overflow-hidden transition-colors duration-300',
        isDark ? 'bg-[#080c14] text-white' : 'bg-slate-100 text-slate-900'
      )}
    >
      {/* ── 1. SOL PANEL: CANLI SAAT, MARKA (GustoERP) & AMBİYANS (Küçük ekranda gizlenir) ── */}
      <div className="hidden md:flex relative md:w-5/12 lg:w-5/12 xl:w-4/12 flex-col justify-between p-8 sm:p-12 md:p-14 overflow-hidden border-r border-slate-800/80 bg-slate-950 shrink-0 text-white">
        {/* Arka Plan Görseli & Koyu Degrade Katmanı */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-luminosity scale-105 transition-transform duration-1000"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?q=80&w=1200&auto=format&fit=crop')`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/85 to-[#080c14]/95" />

        {/* Sol Panel Üst & Orta İçerik */}
        <div className="relative z-10 my-auto space-y-8">
          {/* BÜYÜK DİJİTAL SAAT & TARİH GÖSTERGESİ */}
          <div className="space-y-1">
            <div className="text-5xl sm:text-6xl lg:text-7xl font-extrabold font-mono tracking-tight text-white drop-shadow-md">
              {currentTime}
            </div>
            <div className="text-xs sm:text-sm font-semibold tracking-wider text-amber-400/90 uppercase">
              {currentDate}
            </div>
          </div>

          {/* Ayırıcı Çizgi */}
          <div className="w-full max-w-sm h-px bg-gradient-to-r from-slate-700/80 to-transparent" />

          {/* MARKA & LOGO BÖLÜMÜ (GustoERP & ChefHat) */}
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              {/* ChefHat Logo Rozeti */}
              <div className="inline-flex items-center justify-center w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-xl shadow-amber-500/25 border border-amber-300/30 shrink-0 text-slate-950">
                <ChefHat size={28} className="stroke-[2.2]" />
              </div>

              {/* GustoERP Başlığı */}
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-none">
                  Gusto<span className="text-amber-400">ERP</span>
                </h1>
                <p className="text-xs font-semibold text-slate-400 tracking-wider mt-1 uppercase">
                  POS & Restoran Yönetim Sistemi
                </p>
              </div>
            </div>

            {/* POS Terminal Bilgisi */}
            <p className="text-xs sm:text-sm text-slate-400 font-normal leading-relaxed max-w-sm">
              {l(
                'PosTerminalDescription',
                'POS Terminal Sistemi. Lütfen işlem yapmak için yetkili personeli seçin ve PIN girin.'
              )}
            </p>
          </div>

          {/* Sistem Durum Rozetleri */}
          <div className="flex items-center gap-6 text-xs font-medium pt-2">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span>{l('SystemActive', 'Sistem Aktif')}</span>
            </div>

            <div className="flex items-center gap-2 text-slate-400">
              <Wifi size={14} className="text-slate-400" />
              <span>{l('NetworkConnected', 'Ağ Bağlı')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. SAĞ PANEL: PERSONEL SEÇİCİ, PIN, TEMA DEĞİŞTİRME & ÇIKIŞ BUTONU ── */}
      <div
        className={cn(
          'flex-1 flex flex-col justify-between p-4 sm:p-6 md:p-10 relative overflow-y-auto min-h-full transition-colors duration-300',
          isDark ? 'bg-[#0b0f17] text-white' : 'bg-slate-50 text-slate-900'
        )}
      >
        {/* Üst Çubuk: Tema Değiştirici ve Mobil Başlık */}
        <div className="flex items-center justify-between w-full max-w-[340px] mx-auto mb-2 shrink-0">
          {/* Mobil Başlık (Sol panel gizlendiğinde gösterilir) */}
          <div className="flex md:hidden items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 shadow-md shrink-0">
              <ChefHat size={17} className="stroke-[2.2]" />
            </div>
            <span className={cn('text-base font-extrabold', isDark ? 'text-white' : 'text-slate-900')}>
              Gusto<span className="text-amber-500">ERP</span>
            </span>
          </div>

          <div className="hidden md:block" />

          {/* Tema Değiştirici Buton (Koyu / Açık / Otomatik) */}
          <button
            type="button"
            onClick={cycleThemeMode}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer select-none shadow-2xs',
              isDark
                ? 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white'
                : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900'
            )}
            title={
              themeMode === 'auto'
                ? `${l('ThemeAuto', 'Otomatik (Güneş Batımı)')} [${isDark ? 'Koyu' : 'Açık'}]`
                : isDark
                  ? l('ThemeDark', 'Koyu Mod')
                  : l('ThemeLight', 'Açık Mod')
            }
          >
            {themeMode === 'auto' ? (
              <Monitor size={14} className={isDark ? 'text-blue-400' : 'text-slate-600'} />
            ) : isDark ? (
              <Moon size={14} className="text-blue-400" />
            ) : (
              <Sun size={14} className="text-amber-500" />
            )}
            <span className="capitalize">{isDark ? l('Dark', 'Koyu') : l('Light', 'Açık')}</span>
          </button>
        </div>

        {/* Kilit Gövdesi (Ortalanmış) */}
        <div className="my-auto flex flex-col items-center w-full max-w-[340px] mx-auto py-2">
          {/* Başlık Etiketi */}
          <span
            className={cn(
              'text-[11px] font-bold tracking-[0.2em] uppercase mb-3 text-center',
              isDark ? 'text-slate-400' : 'text-slate-500'
            )}
          >
            {l('ActiveStaff', 'AKTİF PERSONEL')}
          </span>

          {/* Personel Kartı & Değiştirme Açılır Menüsü */}
          <div className="relative w-full mb-6">
            <button
              type="button"
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              className={cn(
                'w-full border rounded-2xl p-3 px-4.5 flex items-center justify-between shadow-xl transition-all cursor-pointer text-left group',
                isDark
                  ? 'bg-[#131924] hover:bg-[#18202d] border-slate-800 hover:border-slate-700 text-slate-100'
                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-900 shadow-sm'
              )}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 text-white font-bold text-sm shrink-0 flex items-center justify-center shadow-inner">
                  {userInitial}
                </div>
                <div className="min-w-0">
                  <div
                    className={cn(
                      'font-bold text-sm truncate transition-colors',
                      isDark ? 'text-slate-100 group-hover:text-white' : 'text-slate-900 group-hover:text-black'
                    )}
                  >
                    {userName}
                  </div>
                  <div
                    className={cn(
                      'text-xs truncate mt-0.5',
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    )}
                  >
                    {userRole}
                  </div>
                </div>
              </div>

              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0',
                  isDark ? 'bg-slate-800/60 group-hover:bg-slate-800 text-slate-400 group-hover:text-slate-200' : 'bg-slate-100 group-hover:bg-slate-200 text-slate-600'
                )}
              >
                <ChevronDown size={16} />
              </div>
            </button>

            {/* Kullanıcı Seçenekleri Dropdown */}
            {isUserMenuOpen && (
              <div
                className={cn(
                  'absolute top-full left-0 right-0 mt-2 border rounded-2xl shadow-2xl p-2 z-30 animate-in fade-in-50 zoom-in-95',
                  isDark ? 'bg-[#171e2c] border-slate-700' : 'bg-white border-slate-200'
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    void logout();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <LogOut size={15} />
                  <span>{l('SwitchUserOrLogout', 'Farklı Kullanıcı / Tam Giriş')}</span>
                </button>
              </div>
            )}
          </div>

          {/* PIN Gösterge Noktaları */}
          <div className="flex items-center justify-center gap-4 mb-2 py-1">
            {[0, 1, 2, 3].map((index) => {
              const isFilled = pin.length > index;
              return (
                <div
                  key={index}
                  className={`transition-all duration-200 rounded-full ${
                    isFilled
                      ? isDark
                        ? 'w-3.5 h-3.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)] border-2 border-white scale-110'
                        : 'w-3.5 h-3.5 bg-slate-900 shadow-[0_0_10px_rgba(15,23,42,0.4)] border-2 border-slate-900 scale-110'
                      : isDark
                        ? 'w-3.5 h-3.5 border-2 border-slate-600 bg-transparent'
                        : 'w-3.5 h-3.5 border-2 border-slate-300 bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          {/* PIN Alt Başlığı veya Hata / Durum Bildirimi */}
          {error ? (
            <div className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-1.5 text-center font-medium my-2 w-full animate-shake">
              {error}
            </div>
          ) : remainingAttempts !== null ? (
            <div className="text-xs text-amber-500 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-1.5 text-center font-medium my-2 w-full">
              {l('AttemptsRemaining', `${remainingAttempts} deneme hakkınız kaldı.`)}
            </div>
          ) : (
            <p
              className={cn(
                'text-xs font-medium text-center mt-2 mb-4',
                isDark ? 'text-slate-400' : 'text-slate-500'
              )}
            >
              {l('EnterSecurityPin', 'Güvenlik PIN kodunu giriniz')}
            </p>
          )}

          {/* 3x4 Ergonomik Dokunmatik Tuş Takımı */}
          {attemptsExceeded ? (
            <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center space-y-3 w-full my-4">
              <ShieldAlert size={28} className="text-rose-500 mx-auto" />
              <p className="text-xs text-rose-600 dark:text-rose-200 font-semibold leading-relaxed">
                {l(
                  'TooManyAttemptsFullLoginRequired',
                  'Çok fazla başarısız deneme yapıldı. Devam etmek için tam giriş yapmanız gerekmektedir.'
                )}
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg transition-colors cursor-pointer"
              >
                {l('LoginWithPassword', 'Kullanıcı Adı ve Şifre ile Giriş')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 w-full my-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleAddDigit(digit)}
                  disabled={isSubmitting}
                  className={cn(
                    'h-16 rounded-2xl border text-2xl font-bold shadow-md flex items-center justify-center transition-all cursor-pointer select-none active:scale-95 disabled:opacity-50',
                    isDark
                      ? 'bg-[#131924] hover:bg-[#1d2636] active:bg-slate-700 border-slate-800/90 hover:border-slate-700 text-white'
                      : 'bg-white hover:bg-slate-100 active:bg-slate-200 border-slate-200 hover:border-slate-300 text-slate-900 shadow-xs'
                  )}
                >
                  {digit}
                </button>
              ))}

              {/* TEMİZLE Butonu */}
              <button
                type="button"
                onClick={handleClear}
                disabled={isSubmitting || pin.length === 0}
                className={cn(
                  'h-16 rounded-2xl text-[11px] font-bold tracking-wider uppercase flex items-center justify-center active:scale-95 transition-all cursor-pointer select-none disabled:opacity-30 disabled:pointer-events-none',
                  isDark
                    ? 'text-slate-400 hover:text-white hover:bg-[#131924]/60'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                )}
              >
                {l('Clear', 'TEMİZLE')}
              </button>

              {/* 0 Butonu */}
              <button
                type="button"
                onClick={() => handleAddDigit('0')}
                disabled={isSubmitting}
                className={cn(
                  'h-16 rounded-2xl border text-2xl font-bold shadow-md flex items-center justify-center transition-all cursor-pointer select-none active:scale-95 disabled:opacity-50',
                  isDark
                    ? 'bg-[#131924] hover:bg-[#1d2636] active:bg-slate-700 border-slate-800/90 hover:border-slate-700 text-white'
                    : 'bg-white hover:bg-slate-100 active:bg-slate-200 border-slate-200 hover:border-slate-300 text-slate-900 shadow-xs'
                )}
              >
                0
              </button>

              {/* ⌫ Silme Butonu */}
              <button
                type="button"
                onClick={handleBackspace}
                disabled={isSubmitting || pin.length === 0}
                aria-label="Sil"
                className={cn(
                  'h-16 rounded-2xl border flex items-center justify-center transition-all cursor-pointer select-none disabled:opacity-30 disabled:pointer-events-none shadow-md active:scale-95',
                  isDark
                    ? 'bg-[#131924] hover:bg-[#1d2636] active:bg-slate-700 border-slate-800/90 hover:border-slate-700 text-slate-300 hover:text-white'
                    : 'bg-white hover:bg-slate-100 active:bg-slate-200 border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-900 shadow-xs'
                )}
              >
                {isSubmitting ? (
                  <Loader2 size={20} className="animate-spin text-amber-500" />
                ) : (
                  <Delete size={20} />
                )}
              </button>
            </div>
          )}

          {/* ── KULLANICI ÇIKIŞ BUTONU (Belirgin & Şık) ── */}
          <div className="w-full mt-4">
            <button
              type="button"
              onClick={() => void logout()}
              className={cn(
                'w-full h-11 rounded-xl font-bold text-xs flex items-center justify-center gap-2.5 cursor-pointer transition-all active:scale-95 shadow-xs border',
                isDark
                  ? 'bg-rose-500/10 hover:bg-rose-500/20 active:bg-rose-500/30 border-rose-500/20 text-rose-400 hover:text-rose-300'
                  : 'bg-rose-50 hover:bg-rose-100 active:bg-rose-200 border-rose-200 text-rose-600 hover:text-rose-700'
              )}
            >
              <LogOut size={16} />
              <span>{l('LogOut', 'Çıkış Yap')}</span>
            </button>
          </div>
        </div>

        {/* Alt Bilgi: Sürüm & Kiosk Modu */}
        <div className="flex flex-col items-center gap-1 text-center mt-2 shrink-0">
          <span
            className={cn(
              'text-[11px] font-medium',
              isDark ? 'text-slate-400' : 'text-slate-500'
            )}
          >
            GustoERP POS v3.4.1 · Kiosk Modu
          </span>
        </div>
      </div>
    </div>
  );
};

export default LockView;
