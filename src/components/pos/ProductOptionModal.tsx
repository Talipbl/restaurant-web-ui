import React, { useState } from 'react';
import { X, Plus, Check } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface ProductOption {
  portion: string;
  notes: string;
  extras: string[];
}

interface ProductOptionModalProps {
  isOpen: boolean;
  productName: string;
  initialPortion?: string;
  initialNotes?: string;
  initialExtras?: string[];
  onClose: () => void;
  onConfirm: (options: ProductOption) => void;
}

const PORTIONS = [
  { id: 'standard', name: 'Tek / Porsiyon', priceMultiplier: 1.0 },
  { id: '1.5', name: '1.5 Porsiyon', priceMultiplier: 1.4 },
  { id: 'double', name: 'Duble Porsiyon', priceMultiplier: 1.8 },
  { id: 'half', name: 'Yarım Porsiyon', priceMultiplier: 0.6 },
];

const EXTRA_OPTIONS = [
  'Ekstra Peynir',
  'Sos Ayrı Olsun',
  'Buzsuz',
  'Az Acılı',
  'Turşu İstemiyor',
  'Ekstra Patates',
  'Taze Pişsin',
  'Glutensiz Ekmek',
];

export const ProductOptionModal: React.FC<ProductOptionModalProps> = ({
  isOpen,
  productName,
  initialPortion = 'Tek / Porsiyon',
  initialNotes = '',
  initialExtras = [],
  onClose,
  onConfirm,
}) => {
  const { l } = useLocalization();
  const [selectedPortion, setSelectedPortion] = useState<string>(initialPortion);
  const [note, setNote] = useState<string>(initialNotes);
  const [selectedExtras, setSelectedExtras] = useState<string[]>(initialExtras);

  if (!isOpen) return null;

  const toggleExtra = (extra: string) => {
    setSelectedExtras(prev =>
      prev.includes(extra) ? prev.filter(e => e !== extra) : [...prev, extra]
    );
  };

  const handleSave = () => {
    onConfirm({
      portion: selectedPortion,
      notes: note,
      extras: selectedExtras,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1100 }}>
      <div className="modal-content" style={{ maxWidth: '520px', borderRadius: '24px' }}>
        <div className="modal-header" style={{ padding: '1.25rem 1.5rem', background: '#F8FAFC' }}>
          <div>
            <h3 className="modal-title" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A' }}>
              {productName}
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: '#64748B' }}>
              {l('ProductOptionDesc', 'Porsiyon, malzeme ve mutfak notu tercihlerini seçin')}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            style={{ borderRadius: '50%' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem' }}>
          {/* Porsiyon Seçimi */}
          <div>
            <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.6rem', color: '#334155' }}>
              {l('Portion', 'Porsiyon')} / {l('SizeSelection', 'Boyut Seçimi')}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.6rem' }}>
              {PORTIONS.map(p => {
                const isSelected = selectedPortion === p.name;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPortion(p.name)}
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      border: isSelected ? '2px solid #0284C7' : '1px solid #CBD5E1',
                      background: isSelected ? '#E0F2FE' : '#FFFFFF',
                      color: isSelected ? '#0369A1' : '#334155',
                      fontWeight: isSelected ? 700 : 500,
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{p.name}</span>
                    {isSelected && <Check size={18} color="#0284C7" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ekstra İstekler & Seçenekler */}
          <div>
            <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.6rem', color: '#334155' }}>
              {l('Extras', 'Ekstralar & Malzemeler')}
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {EXTRA_OPTIONS.map(extra => {
                const isSelected = selectedExtras.includes(extra);
                return (
                  <button
                    key={extra}
                    type="button"
                    onClick={() => toggleExtra(extra)}
                    style={{
                      padding: '0.5rem 0.85rem',
                      borderRadius: '9999px',
                      border: isSelected ? '1px solid #0284C7' : '1px solid #E2E8F0',
                      background: isSelected ? '#0284C7' : '#F1F5F9',
                      color: isSelected ? '#FFFFFF' : '#475569',
                      fontSize: '0.825rem',
                      fontWeight: isSelected ? 700 : 500,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {isSelected ? <Check size={14} /> : <Plus size={14} />}
                    <span>{extra}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Özel Mutfak Notu */}
          <div>
            <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.4rem', color: '#334155' }}>
              {l('Notes', 'Özel Mutfak Notu')}
            </label>
            <textarea
              className="form-control"
              rows={2}
              placeholder={l('KitchenNotePlaceholder', 'Örn: Müşteri sosu bol ve sıcak istiyor...')}
              value={note}
              onChange={e => setNote(e.target.value)}
              style={{ borderRadius: '12px', fontSize: '0.9rem' }}
            />
          </div>
        </div>

        <div className="modal-footer" style={{ padding: '1rem 1.5rem', background: '#F8FAFC' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{ padding: '0.75rem 1.25rem' }}
          >
            {l('Cancel', 'İptal')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            style={{ padding: '0.75rem 1.5rem', minWidth: '130px' }}
          >
            {l('Save', 'Uygula & Kaydet')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductOptionModal;
