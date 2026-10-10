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
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', width: '500px', maxWidth: '92vw', padding: '1.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.4rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{variantModalData.productName}</h3>
              <button type="button" onClick={onCloseVariantModal} aria-label={l('Close', 'Kapat')} style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <p style={{ margin: '0 0 1rem', color: '#64748b', fontSize: '0.85rem' }}>{l('SelectVariantContinue', 'Devam etmek için bir varyant seçin.')}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.65rem' }}>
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
                    style={{ minHeight: '74px', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', padding: '0.7rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.35rem' }}
                  >
                    <span style={{ color: '#0f172a', fontSize: '0.86rem', fontWeight: 800 }}>{suffix}</span>
                    <span style={{ color: '#059669', fontSize: '0.9rem', fontWeight: 800 }}>{l('ListedPrice', 'Liste fiyatı')} {variant.price.toFixed(2)} ₺</span>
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
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', width: '520px', maxWidth: '92vw', maxHeight: '85vh', overflowY: 'auto', padding: '1.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
              {modifierModalData.product.name}
            </h3>
            <p style={{ margin: '0 0 1rem', color: '#64748b', fontSize: '0.85rem' }}>
              {l('ChooseModifiers', 'Ürün seçeneklerini belirleyin. Zorunlu gruplar tamamlanmadan ürün eklenemez.')}
            </p>
            {modifierValidationError && (
              <div role="alert" style={{ margin: '0 0 1rem', padding: '0.7rem 0.8rem', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.8rem', fontWeight: 700 }}>
                {modifierValidationError}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {modifierModalData.groups.map((group) => (
                <section key={group.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.4rem', fontSize: '0.82rem', fontWeight: 800, color: '#334155' }}>
                    <span>{group.name}{group.isRequired ? ' *' : ''}</span>
                    <span style={{ color: '#94a3b8', fontWeight: 600 }}>{group.selectionType === ModifierSelectionType.Single ? l('SingleChoice', 'Tek seçim') : l('MultipleChoice', 'Çoklu seçim')}</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {group.options.map((option) => {
                      const selected = modifierModalData.selectedOptionIds.includes(option.id);
                      const unavailable = option.isAvailableForSale === false || option.isActive === false;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onToggleModifierOption(group, option)}
                          disabled={unavailable}
                          aria-pressed={selected}
                          title={unavailable ? l('ThisOptionUnavailableActi', 'Bu seçenek aktif şubede satışa kapalıdır.') : undefined}
                          style={{ minHeight: '36px', borderRadius: '8px', border: selected ? '2px solid #059669' : '1px solid #cbd5e1', backgroundColor: selected ? '#ecfdf5' : '#ffffff', color: unavailable ? '#94a3b8' : selected ? '#047857' : '#334155', opacity: unavailable ? 0.6 : 1, padding: '0.35rem 0.65rem', fontSize: '0.8rem', fontWeight: 700, cursor: unavailable ? 'not-allowed' : 'pointer' }}
                        >
                          {option.name}{option.extraCharge ? ` (+${option.extraCharge.toFixed(2)} ₺)` : ''}{unavailable ? ` — ${l('Unavailable', 'Satışa kapalı')}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <strong style={{ color: '#0f172a' }}>{l('ExtraCharge', 'Ek ücret')}: {calculatedModifierCharge.toFixed(2)} ₺</strong>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={onCloseModifierModal}>{l('Cancel', 'Vazgeç')}</button>
                <button type="button" disabled={!isModifierModalValid || isProcessingAction} onClick={onConfirmModifierModal} data-testid="confirm-modifiers-btn" className="btn btn-primary">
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
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '420px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#6d28d9', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Gift size={18} />
              <span>{l('CompLine', 'İkram İşlemi')}</span>
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              <strong>{compModalItem.name}</strong>{' '}{l('AreYouSureYou', 'satırını ikram olarak işaretlemek istediğinize emin misiniz?')}
            </p>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                {l('Notes', 'İkram Notu (İsteğe Bağlı)')}
              </label>
              <textarea
                className="form-input"
                rows={2}
                value={compReasonNote}
                onChange={(e) => onCompReasonNoteChange(e.target.value)}
                placeholder={l('CompNotePlaceholder', 'Örn: Müessese ikramı...')}
                style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCloseCompModal}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={onConfirmCompLine}
                data-testid="submit-comp-line-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#6d28d9',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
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
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '420px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertOctagon size={18} />
              <span>{l('WasteLine', 'Zayi Kaydet')}</span>
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              <strong>{wasteModalItem.name}</strong>{' '}{l('WillBeRecordedAs', 'satırı için zayi kaydı oluşturulacaktır.')}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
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
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                  {l('Notes', 'Açıklama Notu')}
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={wasteNote}
                  onChange={(e) => onWasteNoteChange(e.target.value)}
                  placeholder={l('DetailedNote', 'Detaylı not...')}
                  style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCloseWasteModal}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={onConfirmWasteLine}
                data-testid="submit-waste-line-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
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
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '420px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Trash2 size={18} />
              <span>{l('VoidLine', 'Satırı İptal Et')}</span>
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              <strong>{voidModalItem.name}</strong>{' '}{l('CancelLineConfirmation', 'satırını iptal etmek istediğinize emin misiniz?')}
            </p>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                {l('Reason', 'İptal Nedeni')}
              </label>
              <textarea
                className="form-input"
                rows={2}
                value={voidReasonNote}
                onChange={(e) => onVoidReasonNoteChange(e.target.value)}
                placeholder={l('CancellationReason', 'İptal gerekçesi...')}
                style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCloseVoidModal}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={onConfirmVoidLine}
                data-testid="submit-void-line-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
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
