import React, { useEffect } from 'react';
import { AlertTriangle, Save, LogOut, X, Loader2, FileEdit } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface UnsavedChangesModalProps {
  /** Modalin açık veya kapalı olma durumu */
  isOpen: boolean;
  /** Düzenlemeye devam et / Modali kapat (Sayfada kal) */
  onClose?: () => void;
  /** Düzenlemeye devam et / Sayfada kal (onClose ile aynı eylem) */
  onCancel?: () => void;
  /** Değişiklikleri kaydetmeden ayrıl / yoksay */
  onDiscard: () => void;
  /** Opsiyonel: Değişiklikleri kaydedip ayrıl */
  onSave?: () => void | Promise<void>;
  /** Modal başlığı */
  title?: string;
  /** Açıklama veya uyarı mesajı */
  message?: React.ReactNode;
  /** Değiştirilen alan/öğe sayısı (opsiyonel gösterim için) */
  changedCount?: number;
  /** Değiştirilen öğelerin kısa listesi */
  changedItems?: string[];
  /** Kaydet butonu metni (Varsayılan: "Kaydet ve Çık") */
  saveText?: string;
  /** Yoksay/Ayrıl butonu metni (Varsayılan: "Değişiklikleri Yoksay") */
  discardText?: string;
  /** İptal/Kal butonu metni (Varsayılan: "Düzenlemeye Devam Et") */
  cancelText?: string;
  /** Kaydetme işleminin devam ettiğini belirten durum */
  isSaving?: boolean;
  /** Kaydetme sırasındaki buton metni */
  savingText?: string;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  isOpen,
  onClose,
  onCancel,
  onDiscard,
  onSave,
  title,
  message,
  changedCount,
  changedItems,
  saveText,
  discardText,
  cancelText,
  isSaving = false,
  savingText,
}) => {
  const { l } = useLocalization();

  const handleStay = onClose ?? onCancel ?? (() => undefined);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSaving) {
        handleStay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, handleStay]);

  if (!isOpen) return null;

  const resolvedTitle =
    title || l('UnsavedChanges', 'Kaydedilmemiş Değişiklikler', 'Shared');

  const resolvedMessage =
    message ||
    l(
      'YouHaveUnsavedChangesMessage',
      'Yaptığınız değişiklikler henüz kaydedilmedi. Sayfadan ayrılırsanız yapılan değişiklikler kaybolacaktır.',
      'Shared'
    );

  const defaultSaveText =
    saveText || l('SaveAndExit', 'Kaydet ve Çık', 'Shared');

  const defaultDiscardText =
    discardText || l('DiscardChanges', 'Değişiklikleri Yoksay', 'Shared');

  const defaultCancelText =
    cancelText || l('ContinueEditing', 'Düzenlemeye Devam Et', 'Shared');

  const defaultSavingText =
    savingText || l('Saving', 'Kaydediliyor...', 'Shared');

  const handleSave = async () => {
    if (isSaving || !onSave) return;
    await onSave();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      onClick={isSaving ? undefined : handleStay}
      data-testid="unsaved-changes-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-modal-title"
        aria-describedby="unsaved-modal-description"
        className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 z-10 animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Üst Kısım: İkon ve Kapat Butonu */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-amber-100/80 border border-amber-200/80 text-amber-600 shadow-xs">
            <AlertTriangle size={24} className="animate-pulse" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3
                id="unsaved-modal-title"
                className="text-lg font-bold text-slate-900 leading-6 tracking-tight"
              >
                {resolvedTitle}
              </h3>
              {typeof changedCount === 'number' && changedCount > 0 && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                  {changedCount} değişiklik
                </span>
              )}
            </div>

            <div
              id="unsaved-modal-description"
              className="mt-2 text-sm text-slate-600 leading-relaxed"
            >
              {resolvedMessage}
            </div>

            {/* Opsiyonel: Değişen Öğeler Listesi */}
            {changedItems && changedItems.length > 0 && (
              <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70 max-h-32 overflow-y-auto space-y-1">
                <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-1">
                  <FileEdit size={13} />
                  <span>Değiştirilen öğeler:</span>
                </div>
                <ul className="text-xs text-slate-700 space-y-1 pl-4 list-disc">
                  {changedItems.map((item, idx) => (
                    <li key={idx} className="truncate">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {!isSaving && (
            <button
              type="button"
              onClick={handleStay}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
              title={defaultCancelText}
              aria-label="Kapat"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Eylem Butonları */}
        <div className="mt-7 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          {/* Vazgeç / Kal Butonu */}
          <button
            type="button"
            onClick={handleStay}
            disabled={isSaving}
            className="order-3 sm:order-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
          >
            <span>{defaultCancelText}</span>
          </button>

          {/* Değişiklikleri Yoksay Butonu */}
          <button
            type="button"
            onClick={onDiscard}
            disabled={isSaving}
            className="order-2 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 active:bg-rose-200 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
          >
            <LogOut size={16} />
            <span>{defaultDiscardText}</span>
          </button>

          {/* Kaydet ve Çık (Eğer onSave tanımlıysa) */}
          {onSave && (
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="order-1 sm:order-3 px-4.5 py-2.5 rounded-xl text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-sm font-semibold transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{defaultSavingText}</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>{defaultSaveText}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default UnsavedChangesModal;
