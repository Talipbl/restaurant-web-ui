import React, { useState } from 'react';
import { X, Utensils, ShoppingBag, Truck } from 'lucide-react';
import { ServiceType, type TableDto } from '../../api/services';
import { useLocalization } from '../../context/AbpContext';

interface NewOrderModalProps {
  isOpen: boolean;
  tables: TableDto[];
  onClose: () => void;
  onConfirm: (serviceType: ServiceType, tableId?: string, tableName?: string) => void;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  isOpen,
  tables = [],
  onClose,
  onConfirm,
}) => {
  const { l } = useLocalization();
  const [selectedServiceType, setSelectedServiceType] = useState<ServiceType>(ServiceType.Table);
  const [selectedTableId, setSelectedTableId] = useState<string>('');

  if (!isOpen) return null;

  const emptyTables = tables.filter(t => !t.isOccupied);
  const displayTables = emptyTables.length > 0 ? emptyTables : tables;

  const handleConfirm = () => {
    let tableName: string | undefined;
    if (selectedServiceType === ServiceType.Table) {
      const foundTable = displayTables.find(t => t.id === selectedTableId) || displayTables[0];
      tableName = foundTable ? `${l('Tables', 'Masa')} ${foundTable.tableNumber}` : l('Tables', 'Masa');
    } else if (selectedServiceType === ServiceType.Takeout) {
      tableName = `${l('Takeout', 'Gel-Al')} #${Math.floor(10 + Math.random() * 90)}`;
    } else {
      tableName = `${l('Delivery', 'Paket')} #${Math.floor(10 + Math.random() * 90)}`;
    }

    onConfirm(selectedServiceType, selectedTableId || displayTables[0]?.id, tableName);
    onClose();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1100 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '520px',
          borderRadius: '24px',
          background: '#FFFFFF',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)'
        }}
      >
        <div className="modal-header" style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #F1F5F9' }}>
          <div>
            <h3 className="modal-title" style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0F172A' }}>
              {l('NewOrder', 'Yeni Sipariş Aç')}
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: '#64748B' }}>
              {l('SelectOrderTypeDesc', 'Sipariş türünü seçin ve gerekiyorsa masa atayın.')}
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

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
          {/* SIPARİŞ TÜRÜ */}
          <div>
            <label
              className="form-label"
              style={{
                fontWeight: 800,
                fontSize: '0.75rem',
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '0.75rem'
              }}
            >
              {l('OrderType', 'SİPARİŞ TÜRÜ')}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
              {/* Salon */}
              <button
                type="button"
                onClick={() => setSelectedServiceType(ServiceType.Table)}
                style={{
                  padding: '1rem 0.5rem',
                  borderRadius: '16px',
                  border: selectedServiceType === ServiceType.Table ? '2px solid #0284C7' : '1px solid #E2E8F0',
                  background: selectedServiceType === ServiceType.Table ? '#E0F2FE' : '#F8FAFC',
                  color: selectedServiceType === ServiceType.Table ? '#0369A1' : '#334155',
                  fontWeight: selectedServiceType === ServiceType.Table ? 800 : 600,
                  fontSize: '0.95rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <img
                  src="/assets/dine_in_icon.jpg"
                  alt="Salon"
                  style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover' }}
                />
                <span>{l('Salon', 'Salon')}</span>
              </button>

              {/* Gel-Al */}
              <button
                type="button"
                onClick={() => setSelectedServiceType(ServiceType.Takeout)}
                style={{
                  padding: '1rem 0.5rem',
                  borderRadius: '16px',
                  border: selectedServiceType === ServiceType.Takeout ? '2px solid #0284C7' : '1px solid #E2E8F0',
                  background: selectedServiceType === ServiceType.Takeout ? '#E0F2FE' : '#F8FAFC',
                  color: selectedServiceType === ServiceType.Takeout ? '#0369A1' : '#334155',
                  fontWeight: selectedServiceType === ServiceType.Takeout ? 800 : 600,
                  fontSize: '0.95rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <img
                  src="/assets/takeout_icon.jpg"
                  alt="Gel-Al"
                  style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover' }}
                />
                <span>{l('Takeout', 'Gel-Al')}</span>
              </button>

              {/* Paket */}
              <button
                type="button"
                onClick={() => setSelectedServiceType(ServiceType.Delivery)}
                style={{
                  padding: '1rem 0.5rem',
                  borderRadius: '16px',
                  border: selectedServiceType === ServiceType.Delivery ? '2px solid #0284C7' : '1px solid #E2E8F0',
                  background: selectedServiceType === ServiceType.Delivery ? '#E0F2FE' : '#F8FAFC',
                  color: selectedServiceType === ServiceType.Delivery ? '#0369A1' : '#334155',
                  fontWeight: selectedServiceType === ServiceType.Delivery ? 800 : 600,
                  fontSize: '0.95rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <img
                  src="/assets/delivery_icon.jpg"
                  alt="Paket"
                  style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover' }}
                />
                <span>{l('Delivery', 'Paket')}</span>
              </button>
            </div>
          </div>

          {/* Masa Seçimi (Sadece Salon Seçiliyse) */}
          {selectedServiceType === ServiceType.Table && (
            <div>
              <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.4rem', color: '#334155' }}>
                {l('SelectTable', 'Masa Seçimi')}
              </label>
              {displayTables.length === 0 ? (
                <div style={{ padding: '0.75rem', background: '#FEF3C7', borderRadius: '12px', color: '#92400E', fontSize: '0.85rem' }}>
                  {l('NoAvailableTableWarning', 'Sistemde tanımlı boş masa bulunamadı. Genel sipariş oluşturulacaktır.')}
                </div>
              ) : (
                <select
                  className="form-select"
                  value={selectedTableId}
                  onChange={e => setSelectedTableId(e.target.value)}
                  style={{
                    height: '48px',
                    borderRadius: '14px',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    background: '#F8FAFC',
                    borderColor: '#CBD5E1'
                  }}
                >
                  <option value="">-- {l('SelectEmptyTable', 'Boş Masa Seçin')} --</option>
                  {displayTables.map(t => (
                    <option key={t.id} value={t.id}>
                      {l('Tables', 'Masa')} {t.tableNumber} {t.isOccupied ? `(${l('OccupiedTable', 'Dolu')})` : `(${l('EmptyTable', 'Boş')})`}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ padding: '1.25rem 1.5rem', borderTop: '1px solid #F1F5F9', background: '#FFFFFF' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{
              padding: '0.75rem 1.75rem',
              borderRadius: '14px',
              fontWeight: 700,
              fontSize: '0.95rem'
            }}
          >
            {l('Cancel', 'İptal')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirm}
            style={{
              padding: '0.75rem 2.25rem',
              borderRadius: '14px',
              fontWeight: 800,
              fontSize: '0.95rem',
              background: '#0284C7',
              borderColor: '#0284C7'
            }}
          >
            {l('Confirm', 'Tamam')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NewOrderModal;
