import React from 'react';
import {
  X,
  Loader2,
  Gift,
  AlertOctagon,
  Trash2,
} from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { Select } from '../../../components/common/Select';
import { useLocalization } from '../../../context/AbpContext';
import {
  ModifierSelectionType,
  WasteReason,
  type ProductLookupDto,
  type ModifierGroupDto,
  type ModifierOptionDto,
} from '../../../api/services';
import type { OrderItem } from '../types';

export interface PosModalsProps {
  // Service Context Confirm
  pendingServiceContext: { serviceType: any; tableId?: string } | null;
  onConfirmServiceContextChange: () => void;
  onCancelServiceContextChange: () => void;

  // Direct Delivery Confirm
  directDeliveryModalItem: OrderItem | null;
  isProcessingAction: boolean;
  onConfirmDirectDelivery: (item: OrderItem) => void;
  onCancelDirectDelivery: () => void;

  // Variant Modal
  variantModalData: { productName: string; variants: ProductLookupDto[] } | null;
  onCloseVariantModal: () => void;
  onSelectVariant: (variant: ProductLookupDto) => void;

  // Modifier Modal
  modifierModalData: {
    product: ProductLookupDto;
    groups: ModifierGroupDto[];
    selectedOptionIds: string[];
    quantity: number;
  } | null;
  modifierValidationError: string | null;
  isModifierModalValid: boolean;
  calculatedModifierCharge: number;
  onToggleModifierOption: (group: ModifierGroupDto, option: ModifierOptionDto) => void;
  onConfirmModifierModal: () => void;
  onCloseModifierModal: () => void;

  // Comp (İkram) Modal
  compModalItem: OrderItem | null;
  compReasonNote: string;
  onCompReasonNoteChange: (note: string) => void;
  onConfirmCompLine: () => void;
  onCloseCompModal: () => void;

  // Waste (Zayi) Modal
  wasteModalItem: OrderItem | null;
  wasteReason: WasteReason;
  wasteNote: string;
  onWasteReasonChange: (reason: WasteReason) => void;
  onWasteNoteChange: (note: string) => void;
  onConfirmWasteLine: () => void;
  onCloseWasteModal: () => void;

  // Void (İptal) Modal
  voidModalItem: OrderItem | null;
  voidReasonNote: string;
  onVoidReasonNoteChange: (note: string) => void;
  onConfirmVoidLine: () => void;
  onCloseVoidModal: () => void;
}

export const PosModals: React.FC<PosModalsProps> = ({
  pendingServiceContext,
  onConfirmServiceContextChange,
  onCancelServiceContextChange,
  directDeliveryModalItem,
  isProcessingAction,
  onConfirmDirectDelivery,
  onCancelDirectDelivery,
  variantModalData,
  onCloseVariantModal,
  onSelectVariant,
  modifierModalData,
  modifierValidationError,
  isModifierModalValid,
  calculatedModifierCharge,
  onToggleModifierOption,
  onConfirmModifierModal,
  onCloseModifierModal,
  compModalItem,
  compReasonNote,
  onCompReasonNoteChange,
  onConfirmCompLine,
  onCloseCompModal,
  wasteModalItem,
  wasteReason,
  wasteNote,
  onWasteReasonChange,
  onWasteNoteChange,
  onConfirmWasteLine,
  onCloseWasteModal,
  voidModalItem,
  voidReasonNote,
  onVoidReasonNoteChange,
  onConfirmVoidLine,
  onCloseVoidModal,
}) => {
  const { l } = useLocalization();

  return (
    <>
      {/* ══════════════════════════════════════════════════════
          CONFIRMATION DIALOG: Servis Bağlamı Değişikliği
         ══════════════════════════════════════════════════════ */}
      {pendingServiceContext && (
        <ConfirmDialog
          isOpen={true}
          title={l('ServiceContextChange', 'Servis Bağlamı Değişikliği')}
          message={l(
            'YouAreAboutChange',
            'Siparişin servis türünü veya masasını değiştirmek üzeresiniz. Bu işlem mevcut masa ve yeni masa durumlarını güncelleyecektir. Onaylıyor musunuz?'
          )}
          confirmText={l('Confirm', 'Onayla')}
          cancelText={l('Cancel', 'Vazgeç')}
          onConfirm={onConfirmServiceContextChange}
          onClose={onCancelServiceContextChange}
        />
      )}

      {/* ══════════════════════════════════════════════════════
          CONFIRMATION DIALOG: Doğrudan Teslim
         ══════════════════════════════════════════════════════ */}
      {directDeliveryModalItem && (
        <ConfirmDialog
          isOpen={true}
          title={l('DirectDeliveryConfirmation', 'Doğrudan Teslim Onayı')}
          message={
            <span>
              <strong>{directDeliveryModalItem.name}</strong>{' '}
              {l('WillBeMarkedDeliveredWithoutKitchenConfirm', 'mutfağa gönderilmeden Teslim Edildi durumuna alınacak. Onaylıyor musunuz?')}
            </span>
          }
          confirmText={l('DeliverDirectly', 'Doğrudan Teslim')}
          cancelText={l('Cancel', 'Vazgeç')}
          variant="warning"
          loading={isProcessingAction}
          onConfirm={() => onConfirmDirectDelivery(directDeliveryModalItem)}
          onClose={onCancelDirectDelivery}
        />
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: Varyant Seçimi
         ══════════════════════════════════════════════════════ */}
      {variantModalData && (
        <div
          className="modal-backdrop fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-[500px] max-w-[92vw] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between gap-4 mb-1">
              <h3 className="text-lg font-black text-slate-900 dark:text-white m-0">{variantModalData.productName}</h3>
              <button
                type="button"
                onClick={onCloseVariantModal}
                aria-label={l('Close', 'Kapat')}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 m-0 mb-4">{l('SelectVariantContinue', 'Devam etmek için bir varyant seçin.')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {variantModalData.variants.map((variant) => {
                const suffix = variant.name.startsWith(`${variantModalData.productName} - `)
                  ? variant.name.slice(variantModalData.productName.length + 3)
                  : variant.name;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    data-testid={`variant-card-${variant.id}`}
                    onClick={() => {
                      onCloseVariantModal();
                      void onSelectVariant(variant);
                    }}
                    className="min-h-[72px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 p-3 text-left cursor-pointer flex flex-col justify-between gap-1.5 transition-colors shadow-2xs"
                  >
                    <span className="text-slate-900 dark:text-white text-xs font-black truncate">{suffix}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 text-xs font-black">{l('ListedPrice', 'Liste fiyatı')} {variant.price.toFixed(2)} ₺</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: Modifier Seçimi
         ══════════════════════════════════════════════════════ */}
      {modifierModalData && (
        <div
          className="modal-backdrop fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-[520px] max-w-[92vw] max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
            <h3 className="text-lg font-black text-slate-900 dark:text-white mb-1">
              {modifierModalData.product.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {l('ChooseModifiers', 'Ürün seçeneklerini belirleyin. Zorunlu gruplar tamamlanmadan ürün eklenemez.')}
            </p>
            {modifierValidationError && (
              <div role="alert" className="mb-4 p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold">
                {modifierValidationError}
              </div>
            )}

            <div className="flex flex-col gap-4">
              {modifierModalData.groups.map((group) => (
                <section key={group.id}>
                  <div className="flex justify-between items-center gap-2 mb-2 text-xs font-black text-slate-700 dark:text-slate-300">
                    <span>{group.name}{group.isRequired ? ' *' : ''}</span>
                    <span className="text-slate-400 font-semibold">{group.selectionType === ModifierSelectionType.Single ? l('SingleChoice', 'Tek seçim') : l('MultipleChoice', 'Çoklu seçim')}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {group.options.map((option) => {
                      const selected = modifierModalData.selectedOptionIds.includes(option.id);
                      const unavailable = option.isAvailableForSale === false || option.isActive === false;
                      const tone = unavailable
                        ? 'opacity-50 border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                        : selected
                        ? 'border-2 border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700';

                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onToggleModifierOption(group, option)}
                          disabled={unavailable}
                          aria-pressed={selected}
                          title={unavailable ? l('ThisOptionUnavailableActi', 'Bu seçenek aktif şubede satışa kapalıdır.') : undefined}
                          className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${tone}`}
                        >
                          {option.name}{option.extraCharge ? ` (+${option.extraCharge.toFixed(2)} ₺)` : ''}{unavailable ? ` — ${l('Unavailable', 'Satışa kapalı')}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <div className="flex justify-between items-center gap-3 mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
              <strong className="text-sm font-black text-slate-900 dark:text-white">{l('ExtraCharge', 'Ek ücret')}: {calculatedModifierCharge.toFixed(2)} ₺</strong>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary min-h-[44px]" onClick={onCloseModifierModal}>{l('Cancel', 'Vazgeç')}</button>
                <button type="button" disabled={!isModifierModalValid || isProcessingAction} onClick={onConfirmModifierModal} data-testid="confirm-modifiers-btn" className="btn btn-primary min-h-[44px]">
                  {l('AddToCart', 'Sepete Ekle')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: İkram (Comp Line)
         ══════════════════════════════════════════════════════ */}
      {compModalItem && (
        <div
          className="modal-backdrop fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-[420px] max-w-[90vw] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
            <h3 className="text-lg font-black text-purple-600 dark:text-purple-400 flex items-center gap-2 mb-2">
              <Gift size={20} />
              <span>{l('CompLine', 'İkram İşlemi')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              <strong>{compModalItem.name}</strong>{' '}{l('AreYouSureYou', 'satırını ikram olarak işaretlemek istediğinize emin misiniz?')}
            </p>

            <div className="mb-5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                {l('Notes', 'İkram Notu (İsteğe Bağlı)')}
              </label>
              <textarea
                className="form-input w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white p-3 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                rows={2}
                value={compReasonNote}
                onChange={(e) => onCompReasonNoteChange(e.target.value)}
                placeholder={l('CompNotePlaceholder', 'Örn: Müessese ikramı...')}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-secondary min-h-[44px]"
                onClick={onCloseCompModal}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={onConfirmCompLine}
                data-testid="submit-comp-line-btn"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'İkram Yap')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: Zayi (Waste Line)
         ══════════════════════════════════════════════════════ */}
      {wasteModalItem && (
        <div
          className="modal-backdrop fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-[420px] max-w-[90vw] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
            <h3 className="text-lg font-black text-rose-600 dark:text-rose-400 flex items-center gap-2 mb-2">
              <AlertOctagon size={20} />
              <span>{l('WasteLine', 'Zayi Kaydet')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              <strong>{wasteModalItem.name}</strong>{' '}{l('WillBeRecordedAs', 'satırı için zayi kaydı oluşturulacaktır.')}
            </p>

            <div className="flex flex-col gap-3 mb-5">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  {l('WasteReason', 'Zayi Nedeni')}
                </label>
                <Select
                  value={String(wasteReason)}
                  onChange={(val) => onWasteReasonChange(Number(val) as WasteReason)}
                  options={[
                    { value: String(WasteReason.Dropped), label: l('WasteReasonDropped', 'Düşürüldü') },
                    { value: String(WasteReason.WrongOrder), label: l('WasteReasonWrongOrder', 'Yanlış Sipariş') },
                    { value: String(WasteReason.CustomerReturn), label: l('CustomerReturn', 'Müşteri İadesi') },
                    { value: String(WasteReason.CookingError), label: l('CookingError', 'Pişirme Hatası') },
                    { value: String(WasteReason.ExpiredOrSpoiled), label: 'Son Kullanma / Bozulma' },
                    { value: String(WasteReason.Other), label: l('WasteReasonOther', 'Diğer') },
                  ]}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  {l('Notes', 'Açıklama Notu')}
                </label>
                <textarea
                  className="form-input w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white p-3 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                  rows={2}
                  value={wasteNote}
                  onChange={(e) => onWasteNoteChange(e.target.value)}
                  placeholder={l('DetailedNote', 'Detaylı not...')}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-secondary min-h-[44px]"
                onClick={onCloseWasteModal}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={onConfirmWasteLine}
                data-testid="submit-waste-line-btn"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'Zayi Kaydet')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: İptal (Void Line)
         ══════════════════════════════════════════════════════ */}
      {voidModalItem && (
        <div
          className="modal-backdrop fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-[420px] max-w-[90vw] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
            <h3 className="text-lg font-black text-rose-600 dark:text-rose-400 flex items-center gap-2 mb-2">
              <Trash2 size={20} />
              <span>{l('VoidLine', 'Satırı İptal Et')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              <strong>{voidModalItem.name}</strong>{' '}{l('CancelLineConfirmation', 'satırını iptal etmek istediğinize emin misiniz?')}
            </p>

            <div className="mb-5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                {l('Reason', 'İptal Nedeni')}
              </label>
              <textarea
                className="form-input w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white p-3 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                rows={2}
                value={voidReasonNote}
                onChange={(e) => onVoidReasonNoteChange(e.target.value)}
                placeholder={l('CancellationReason', 'İptal gerekçesi...')}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-secondary min-h-[44px]"
                onClick={onCloseVoidModal}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={onConfirmVoidLine}
                data-testid="submit-void-line-btn"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'İptal Et')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PosModals;
