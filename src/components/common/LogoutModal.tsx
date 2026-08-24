import React, { useEffect } from 'react';
import { LogOut, X, Loader2, Store, User as UserIcon, AlertTriangle } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import type { User } from 'oidc-client-ts';

export interface LogoutModalProps {
  /** Modalin açık veya kapalı durumu */
  isOpen: boolean;
  /** Modali kapatma (Vazgeç / İptal) */
  onClose: () => void;
  /** Oturumu kapatma eylemi */
  onConfirmLogout: () => void | Promise<void>;
  /** Aktif kullanıcı nesnesi veya detayları */
  user?: User | null | { profile?: { name?: string; preferred_username?: string; email?: string } };
  /** Kullanıcı rolü adı */
  roleName?: string;
  /** Oturum kapatma işleminin sürdüğünü belirten durum */
  isLoggingOut?: boolean;
}

export const LogoutModal: React.FC<LogoutModalProps> = ({
  isOpen,
  onClose,
  onConfirmLogout,
  user,
  roleName = 'Yönetici / Kasadar',
  isLoggingOut = false,
}) => {
  const { l } = useLocalization();
  const { currentOu, isBranchSelected } = useRestaurant();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoggingOut) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoggingOut, onClose]);

  if (!isOpen) return null;

  const username =
    user?.profile?.name ||
    user?.profile?.preferred_username ||
    user?.profile?.email ||
    'Caner Yıldız';

  const userInitial = username.charAt(0).toUpperCase();

  const branchDisplayName = isBranchSelected && currentOu?.displayName
    ? currentOu.displayName
    : l('NoBranchSelected', 'Şube Seçilmedi', 'Shared');

  const handleConfirm = async () => {
    if (isLoggingOut) return;
    await onConfirmLogout();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      onClick={isLoggingOut ? undefined : onClose}
      data-testid="logout-modal-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-modal-title"
        aria-describedby="logout-modal-description"
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-10 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Üst Başlık & Kapat Butonu */}
        <div className="flex items-start justify-between p-6 pb-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-100/80 border border-rose-200/80 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
              <LogOut size={22} />
            </div>
            <div>
              <h3 id="logout-modal-title" className="text-lg font-bold text-slate-900 leading-tight">
                {l('LogoutModalTitle', 'Oturumu Kapat', 'Shared')}
              </h3>
              <p id="logout-modal-description" className="text-xs text-slate-500 mt-0.5">
                {l('LogoutModalSubtitle', 'GustoERP oturumunuzu sonlandırmak üzeresiniz.', 'Shared')}
              </p>
            </div>
          </div>

          {!isLoggingOut && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              title={l('Cancel', 'Vazgeç', 'Shared')}
              aria-label="Kapat"
              data-testid="logout-modal-close-icon-btn"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Modal İçeriği */}
        <div className="p-6 space-y-4">
          {/* Kullanıcı Profili Özeti */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-800 to-slate-900 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                  {userInitial}
                </div>
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" title="Çevrimiçi" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">
                  {username}
                </div>
                <div className="text-xs text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
                  <UserIcon size={12} className="text-slate-400 shrink-0" />
                  <span>{roleName}</span>
                </div>
              </div>
            </div>

            {/* Aktif Şube Rozeti */}
            <div className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/80 text-sky-700 text-xs font-semibold flex items-center gap-1.5 shrink-0">
              <Store size={13} className="text-sky-600 shrink-0" />
              <span className="max-w-[100px] truncate">{branchDisplayName}</span>
            </div>
          </div>

          {/* Uyarı Kutusu */}
          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2.5">
            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              {l(
                'LogoutWarningNote',
                'Açık adisyonlarınız veya kaydedilmemiş sipariş verileriniz varsa lütfen çıkış yapmadan önce kontrol ediniz.',
                'Shared'
              )}
            </div>
          </div>
        </div>

        {/* Modal Alt Butonları */}
        <div className="p-6 pt-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoggingOut}
            data-testid="logout-cancel-btn"
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {l('ContinueSession', 'Oturuma Devam Et', 'Shared')}
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isLoggingOut}
            data-testid="logout-submit-btn"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed bg-rose-600 hover:bg-rose-500 active:bg-rose-700 shadow-rose-600/20"
          >
            {isLoggingOut ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>{l('LoggingOut', 'Çıkış Yapılıyor...', 'Shared')}</span>
              </>
            ) : (
              <>
                <LogOut size={16} />
                <span>{l('ConfirmLogout', 'Çıkış Yap', 'Shared')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LogoutModal;
