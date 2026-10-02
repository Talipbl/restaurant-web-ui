import React, { useCallback, useEffect, useState } from 'react';
import { ChefHat, Delete, Loader2, User, WifiOff } from 'lucide-react';
import { boxLogin } from '../../api/services/account/boxAccountService';
import { useLocalization } from '../../context/AbpContext';
import { useTheme } from '../../context/ThemeContext';
import { APP_BASE_PATH } from '../../config/basePath';
import { cn } from '../../lib/utils';

const PIN_LENGTH = 4;
const LAST_USER_STORAGE_KEY = '__box_last_user';

/**
 * Şube kutusunun giriş ekranı (kullanıcı adı + PIN).
 *
 * Buluttaki Razor `/Account/Login` sayfasının kutuda karşılığı yoktur; kutu yalnız API ve SPA
 * servis eder. Bu ekran olmadan kutudaki her anonim istek 404'e gidip beyaz ekranla
 * sonuçlanıyordu.
 *
 * <p>
 * Kilit ekranından (`LockView`) ayrı olmasının sebebi somut: kilit ekranı oturumu AÇIK olan
 * kullanıcıyı `currentUser`'dan okur ve yalnız PIN sorar. Burada oturum yoktur, dolayısıyla
 * kullanıcının kim olduğu da sorulmak zorundadır.
 * </p>
 */
export const BoxLoginView: React.FC = () => {
  const { l } = useLocalization();
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === 'dark';

  const [userName, setUserName] = useState(
    () => localStorage.getItem(LAST_USER_STORAGE_KEY) ?? ''
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
      setCurrentDate(
        now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = useCallback(
    async (pinToSubmit: string) => {
      if (isSubmitting) return;

      const trimmedUserName = userName.trim();
      if (!trimmedUserName) {
        setError(l('BoxLoginUserNameRequired', 'Önce kullanıcı adınızı girin.'));
        setPin('');
        return;
      }

      setIsSubmitting(true);
      setError(null);

      try {
        await boxLogin(trimmedUserName, pinToSubmit);
        localStorage.setItem(LAST_USER_STORAGE_KEY, trimmedUserName);
        // Tam sayfa yükleme bilinçli: ABP application-configuration (yetkiler, ayarlar,
        // lokalizasyon) uygulama açılışında bir kez çekiliyor ve giriş sonrası yeni oturumla
        // baştan kurulmak zorunda. SPA içi yönlendirme eski anonim yapılandırmayla devam ederdi.
        window.location.assign(`${APP_BASE_PATH}/`);
      } catch (err: any) {
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            l('BoxLoginFailed', 'Giriş yapılamadı. Kullanıcı adı veya PIN hatalı.')
        );
        setPin('');
        setIsSubmitting(false);
      }
    },
    [isSubmitting, userName, l]
  );

  const handleAddDigit = (digit: string) => {
    if (pin.length >= PIN_LENGTH || isSubmitting) return;
    const newPin = pin + digit;
    setPin(newPin);
    setError(null);
    if (newPin.length === PIN_LENGTH) {
      void handleSubmit(newPin);
    }
  };

  const handleBackspace = () => {
    if (isSubmitting) return;
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  };

  const handleClear = () => {
    if (isSubmitting) return;
    setPin('');
    setError(null);
  };

  // Fiziksel klavye desteği. Kullanıcı adı alanı odaktayken devre dışı: kullanıcı adları da
  // rakam içerebilir, o rakamlar PIN'e düşerse alan sessizce yanlış dolar.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isSubmitting) return;
      if (document.activeElement?.tagName === 'INPUT') return;

      if (event.key >= '0' && event.key <= '9') {
        handleAddDigit(event.key);
      } else if (event.key === 'Backspace') {
        handleBackspace();
      } else if (event.key === 'Escape' || event.key === 'Delete') {
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, isSubmitting, userName]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-[9999] flex select-none font-sans overflow-hidden transition-colors duration-300',
        isDark ? 'bg-[#080c14] text-white' : 'bg-slate-100 text-slate-900'
      )}
    >
      {/* ── SOL PANEL: SAAT, MARKA ── */}
      <div className="hidden md:flex relative md:w-5/12 xl:w-4/12 flex-col justify-between p-8 sm:p-12 md:p-14 overflow-hidden border-r border-slate-800/80 bg-slate-950 shrink-0 text-white">
        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/85 to-[#080c14]/95" />

        <div className="relative z-10 my-auto space-y-8">
          <div className="space-y-1">
            <div className="text-5xl sm:text-6xl lg:text-7xl font-extrabold font-mono tracking-tight text-white drop-shadow-md">
              {currentTime}
            </div>
            <div className="text-xs sm:text-sm font-semibold tracking-wider text-amber-400/90 uppercase">
              {currentDate}
            </div>
          </div>

          <div className="w-full max-w-sm h-px bg-gradient-to-r from-slate-700/80 to-transparent" />

          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="inline-flex items-center justify-center w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-xl shadow-amber-500/25 border border-amber-300/30 shrink-0 text-slate-950">
                <ChefHat size={28} className="stroke-[2.2]" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-none">
                  Gusto<span className="text-amber-400">ERP</span>
                </h1>
                <p className="text-xs font-semibold text-slate-400 tracking-wider mt-1 uppercase">
                  {l('BoxTerminalSubtitle', 'ŞUBE TERMİNALİ')}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-400 font-normal leading-relaxed max-w-sm">
              {l(
                'BoxLoginDescription',
                'Bu terminal şube kutusu üzerinde çalışır ve bulut bağlantısı kesikken de satış yapar. Kullanıcı adınızı ve PIN kodunuzu girin.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-400 pt-2">
            <WifiOff size={14} />
            <span>{l('BoxWorksOffline', 'Bulut kesikse de çalışır')}</span>
          </div>
        </div>
      </div>

      {/* ── SAĞ PANEL: KULLANICI ADI + PIN ── */}
      <div
        className={cn(
          'flex-1 flex flex-col justify-center p-4 sm:p-6 md:p-10 relative overflow-y-auto min-h-full transition-colors duration-300',
          isDark ? 'bg-[#0b0f17] text-white' : 'bg-slate-50 text-slate-900'
        )}
      >
        <div className="my-auto flex flex-col items-center w-full max-w-[340px] mx-auto py-2">
          <div className="flex md:hidden items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 shadow-md shrink-0">
              <ChefHat size={17} className="stroke-[2.2]" />
            </div>
            <span className={cn('text-base font-extrabold', isDark ? 'text-white' : 'text-slate-900')}>
              Gusto<span className="text-amber-500">ERP</span>
            </span>
          </div>

          <span
            className={cn(
              'text-[11px] font-bold tracking-[0.2em] uppercase mb-3 text-center',
              isDark ? 'text-slate-400' : 'text-slate-500'
            )}
          >
            {l('BoxLoginTitle', 'ŞUBE TERMİNALİ GİRİŞİ')}
          </span>

          {/* Kullanıcı adı */}
          <div className="relative w-full mb-6">
            <User
              size={16}
              className={cn(
                'absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none',
                isDark ? 'text-slate-500' : 'text-slate-400'
              )}
            />
            <input
              type="text"
              value={userName}
              onChange={(e) => {
                setUserName(e.target.value);
                setError(null);
              }}
              disabled={isSubmitting}
              autoComplete="username"
              autoFocus={!userName}
              placeholder={l('UserName', 'Kullanıcı adı')}
              aria-label={l('UserName', 'Kullanıcı adı')}
              className={cn(
                'w-full h-12 pl-11 pr-4 rounded-2xl border text-sm font-semibold shadow-xl transition-all outline-none disabled:opacity-60',
                isDark
                  ? 'bg-[#131924] border-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-amber-500/70'
                  : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-amber-500/70 shadow-sm'
              )}
            />
          </div>

          {/* PIN göstergesi */}
          <div className="flex items-center justify-center gap-4 mb-2 py-1">
            {Array.from({ length: PIN_LENGTH }).map((_, index) => {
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

          {error ? (
            <div
              role="alert"
              className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-1.5 text-center font-medium my-2 w-full"
            >
              {error}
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

          {/* Tuş takımı */}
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
              {l('ClearPin', 'TEMİZLE')}
            </button>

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

            <button
              type="button"
              onClick={handleBackspace}
              disabled={isSubmitting || pin.length === 0}
              aria-label={l('Delete', 'Sil')}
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
        </div>

        <div className="flex flex-col items-center gap-1 text-center mt-2 shrink-0">
          <span className={cn('text-[11px] font-medium', isDark ? 'text-slate-400' : 'text-slate-500')}>
            {l('BoxTerminalFooter', 'GustoERP Şube Terminali · Kiosk Modu')}
          </span>
        </div>
      </div>
    </div>
  );
};

export default BoxLoginView;
