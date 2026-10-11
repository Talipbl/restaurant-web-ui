import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarCheck } from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { businessDayService } from '../../../api/services/shared/businessDayService';
import { parseApiError } from '../../../utils/apiErrorHandler';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Toast from '../../../components/common/Toast';

export const PERMISSION_BUSINESS_DAY_OPEN = 'Shared.BusinessDay.Open';

export interface OpenBusinessDayActionProps {
  isOpen: boolean;
  hasError: boolean;
  className?: string;
}

/**
 * İş günü kapalıyken günü operasyon ana ekranından açar. Günlük Operasyon ekranı yönetim alanında
 * olduğu için yönetim izni olmayan kasiyerin günü açabileceği tek yer burasıdır.
 */
export const OpenBusinessDayAction: React.FC<OpenBusinessDayActionProps> = ({
  isOpen,
  hasError,
  className = '',
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const queryClient = useQueryClient();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const canOpen = isGranted(PERMISSION_BUSINESS_DAY_OPEN);

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await businessDayService.open();
      await queryClient.invalidateQueries({ queryKey: ['operational', 'business-day'] });
      setToast({ message: l('HomeBusinessDayOpened', 'İş günü açıldı.'), type: 'success' });
    } catch (err) {
      const parsed = parseApiError(err, l('HomeBusinessDayOpenFailed', 'İş günü açılamadı.'));
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setIsSubmitting(false);
      setIsConfirmOpen(false);
    }
  };

  const showButton = canOpen && !isOpen && !hasError;

  return (
    <>
      {showButton && (
        <button
          type="button"
          onClick={() => setIsConfirmOpen(true)}
          disabled={isSubmitting}
          data-testid="home-open-business-day-btn"
          className={`w-full min-h-[48px] flex items-center justify-center gap-2 px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm shadow-sm active:scale-[0.98] disabled:opacity-50 ${className}`}
        >
          <CalendarCheck size={18} />
          <span>{l('HomeOpenBusinessDay', 'Günü aç')}</span>
        </button>
      )}

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirm}
        title={l('HomeOpenBusinessDayConfirmTitle', 'İş gününü aç')}
        message={l(
          'HomeOpenBusinessDayConfirmMessage',
          'Bu şube için yeni iş günü başlatılacak. Satış ve kasa işlemleri bu güne yazılır.',
        )}
        confirmText={l('HomeOpenBusinessDay', 'Günü aç')}
        variant="info"
        loading={isSubmitting}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
};

export default OpenBusinessDayAction;
