import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import UnsavedChangesModal from '../components/common/UnsavedChangesModal';

export interface GuardOptions {
  /** Form veya verinin değiştirilip değiştirilmediği (Dirty flag) */
  isDirty?: boolean;
  /** Opsiyonel: Değişiklikleri kaydedip ayrılma fonksiyonu */
  onSave?: () => void | Promise<void>;
  /** Opsiyonel: Değişiklikleri kaydetmeden kapatırken özel temizlik eylemi */
  onDiscard?: () => void;
  /** Modal başlığı */
  title?: string;
  /** Açıklama veya uyarı mesajı */
  message?: React.ReactNode;
  /** Değiştirilen alan/öğe sayısı */
  changedCount?: number;
  /** Değiştirilen öğelerin kısa listesi */
  changedItems?: string[];
  /** Kaydet butonu metni */
  saveText?: string;
  /** Yoksay/Ayrıl butonu metni */
  discardText?: string;
  /** İptal/Kal butonu metni */
  cancelText?: string;
}

export interface UnsavedChangesContextType {
  /**
   * Belirtilen eylemi (örneğin drawer kapatma) denetler.
   * isDirty false ise doğrudan eylemi çalıştırır.
   * isDirty true ise merkezi UnsavedChangesModal'ı açar.
   */
  confirmAction: (onProceed: () => void, options?: GuardOptions) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextType | undefined>(undefined);

export const UnsavedChangesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    onProceed?: () => void;
    options?: GuardOptions;
    isSaving?: boolean;
  }>({
    isOpen: false,
  });

  const confirmAction = useCallback((onProceed: () => void, options?: GuardOptions) => {
    if (!options?.isDirty) {
      onProceed();
      return;
    }
    setModalState({
      isOpen: true,
      onProceed,
      options,
      isSaving: false,
    });
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalState({ isOpen: false });
  }, []);

  const handleDiscard = useCallback(() => {
    const proceed = modalState.onProceed;
    const customDiscard = modalState.options?.onDiscard;
    setModalState({ isOpen: false });
    if (customDiscard) {
      customDiscard();
    }
    if (proceed) {
      proceed();
    }
  }, [modalState]);

  const handleSave = useCallback(async () => {
    const saveFn = modalState.options?.onSave;
    const proceed = modalState.onProceed;

    if (!saveFn) {
      handleDiscard();
      return;
    }

    setModalState((prev) => ({ ...prev, isSaving: true }));
    try {
      await saveFn();
      setModalState({ isOpen: false });
      if (proceed) {
        proceed();
      }
    } catch {
      setModalState((prev) => ({ ...prev, isSaving: false }));
    }
  }, [modalState, handleDiscard]);

  const contextValue = useMemo(() => ({ confirmAction }), [confirmAction]);

  return (
    <UnsavedChangesContext.Provider value={contextValue}>
      {children}
      <UnsavedChangesModal
        isOpen={modalState.isOpen}
        onClose={handleCloseModal}
        onCancel={handleCloseModal}
        onDiscard={handleDiscard}
        onSave={modalState.options?.onSave ? handleSave : undefined}
        title={modalState.options?.title}
        message={modalState.options?.message}
        changedCount={modalState.options?.changedCount}
        changedItems={modalState.options?.changedItems}
        saveText={modalState.options?.saveText}
        discardText={modalState.options?.discardText}
        cancelText={modalState.options?.cancelText}
        isSaving={modalState.isSaving}
      />
    </UnsavedChangesContext.Provider>
  );
};

export const useUnsavedChanges = (): UnsavedChangesContextType => {
  const context = useContext(UnsavedChangesContext);
  if (!context) {
    // Fallback if component is rendered outside provider: execute directly
    return {
      confirmAction: (onProceed: () => void, options?: GuardOptions) => {
        if (options?.isDirty) {
          const ok = window.confirm('Kaydedilmemiş değişiklikleriniz var. Çıkmak istediğinize emin misiniz?');
          if (!ok) return;
        }
        onProceed();
      },
    };
  }
  return context;
};

export default UnsavedChangesProvider;
