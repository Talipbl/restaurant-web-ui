import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useIsSessionLocked, setSessionLocked } from '../../state/sessionLockStore';
import LockView from '../../views/auth/LockView';

interface SessionLockOverlayProps {
  warningSecondsLeft: number | null;
  onExtendSession: () => void;
}

/**
 * Oturum kilitli olduğunda tam ekran POS Kiosk Kilit Ekranını (LockView) render eder.
 * Hareketsizlik zaman aşımına 30 saniye kaldığında ise sağ altta şık bir uyarı kartı gösterir.
 */
export const SessionLockOverlay: React.FC<SessionLockOverlayProps> = ({
  warningSecondsLeft,
  onExtendSession,
}) => {
  const isLocked = useIsSessionLocked();
  const { l } = useLocalization();

  if (isLocked) {
    return <LockView onUnlocked={() => setSessionLocked(false)} />;
  }

  if (warningSecondsLeft !== null) {
    return (
      <div className="fixed bottom-6 right-6 z-[9998] flex items-center gap-3.5 max-w-sm p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl animate-in slide-in-from-bottom-5 duration-300">
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 flex items-center justify-center text-amber-600 shrink-0">
          <ShieldAlert size={22} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {l('InactivityWarningTitle', 'Hareketsizlik Nedeniyle Kilitlenecek')}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {l(
              'InactivityWarningBody',
              `${warningSecondsLeft} saniye içinde oturum kilitlenecek.`
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onExtendSession}
          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-bold text-xs shadow-md shadow-amber-600/20 whitespace-nowrap transition-all cursor-pointer"
        >
          {l('StillHere', 'Hâlâ Buradayım')}
        </button>
      </div>
    );
  }

  return null;
};

export default SessionLockOverlay;
