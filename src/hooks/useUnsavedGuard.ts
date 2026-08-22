import { useEffect, useCallback } from 'react';
import { useUnsavedChanges, type GuardOptions } from '../context/UnsavedChangesContext';

export interface UseUnsavedGuardProps extends GuardOptions {
  /** Tarayıcı sekmesini kapatırken/yenilerken koruma uygulanıp uygulanmayacağı (Varsayılan: true) */
  enableBeforeUnload?: boolean;
}

/**
 * Form ve Çekmece (Drawer) kapatma işlemlerini merkezi UnsavedChangesModal ile denetleyen hook.
 * Form kirli (isDirty: true) olduğunda:
 * - guardClose(onProceed) çağrıldığında merkezi modalı açar.
 * - Otomatik olarak tarayıcı beforeunload korumasını aktif eder.
 */
export function useUnsavedGuard(options: UseUnsavedGuardProps) {
  const { confirmAction } = useUnsavedChanges();
  const { isDirty = false, enableBeforeUnload = true } = options;

  // 1. Tarayıcı Tab/Refresh Koruma Entegrasyonu
  useEffect(() => {
    if (!isDirty || !enableBeforeUnload) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      const msg = 'Kaydedilmemiş değişiklikleriniz var. Sayfadan ayrılmak istediğinize emin misiniz?';
      event.returnValue = msg;
      return msg;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty, enableBeforeUnload]);

  // 2. Kapatma veya Sayfa İçi Eylem Denetleyici Yardımcısı
  const guardClose = useCallback(
    (onProceed: () => void, customOptions?: GuardOptions) => {
      confirmAction(onProceed, { ...options, ...customOptions });
    },
    [confirmAction, options]
  );

  return {
    guardClose,
  };
}

export default useUnsavedGuard;
