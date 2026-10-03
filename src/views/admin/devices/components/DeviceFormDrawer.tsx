import React, { useState, useEffect } from 'react';
import { useLocalization } from '../../../../context/AbpContext';
import { Drawer } from '../../../../components/common/Drawer';
import type { DeviceDto, DeviceKind, CreateDeviceDto, UpdateDeviceDto } from '../../../../api/services/devices/deviceTypes';
import { Info } from 'lucide-react';

interface DeviceFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  device: DeviceDto | null;
  branchBoxId: string;
  organizationUnitId: string;
  onSave: (input: CreateDeviceDto | UpdateDeviceDto, isEdit: boolean) => Promise<void>;
}

export const DeviceFormDrawer: React.FC<DeviceFormDrawerProps> = ({
  isOpen,
  onClose,
  device,
  branchBoxId,
  organizationUnitId,
  onSave,
}) => {
  const { l } = useLocalization();
  const isEdit = Boolean(device);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<DeviceKind>('Printer');
  const [driverKey, setDriverKey] = useState('escpos-network');
  const [connectionInfo, setConnectionInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (device) {
      setName(device.name || '');
      setKind(device.kind || 'Printer');
      setDriverKey(device.driverKey || '');
      setConnectionInfo(device.connectionInfo || '');
    } else {
      setName('');
      setKind('Printer');
      setDriverKey('escpos-network');
      setConnectionInfo('');
    }
    setErrorMsg(null);
  }, [device, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg(l('NameRequired', 'Cihaz adı zorunludur.'));
      return;
    }
    if (!driverKey.trim()) {
      setErrorMsg(l('DriverKeyRequired', 'Sürücü anahtarı zorunludur.'));
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (isEdit) {
        const updateInput: UpdateDeviceDto = {
          name: name.trim(),
          driverKey: driverKey.trim(),
          connectionInfo: connectionInfo.trim() || null,
        };
        await onSave(updateInput, true);
      } else {
        const createInput: CreateDeviceDto = {
          organizationUnitId,
          branchBoxId,
          kind,
          name: name.trim(),
          driverKey: driverKey.trim(),
          connectionInfo: connectionInfo.trim() || null,
        };
        await onSave(createInput, false);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || l('SaveFailed', 'Cihaz kaydedilirken bir hata oluştu.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? l('EditDevice', 'Cihazı Düzenle') : l('AddDevice', 'Yeni Cihaz Ekle')}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1rem 0' }}>
        {errorMsg && (
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '6px',
              backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.1))',
              color: 'var(--color-danger, #dc2626)',
              fontSize: '0.85rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Cihaz Adı */}
        <div className="form-group">
          <label htmlFor="device-name" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
            {l('DeviceName', 'Cihaz Adı')} *
          </label>
          <input
            id="device-name"
            type="text"
            className="form-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ör. Kasa Fiş Yazıcısı 1"
            maxLength={128}
            required
            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
          />
        </div>

        {/* Cihaz Türü (Yalnızca yeni oluştururken seçilebilir) */}
        <div className="form-group">
          <label htmlFor="device-kind" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
            {l('DeviceKind', 'Cihaz Türü')} *
          </label>
          <select
            id="device-kind"
            className="form-control"
            value={kind}
            disabled={isEdit}
            onChange={(e) => {
              const selectedKind = e.target.value as DeviceKind;
              setKind(selectedKind);
              // Otomatik önerilen sürücü
              if (selectedKind === 'Printer') setDriverKey('escpos-network');
              else if (selectedKind === 'CashDrawer') setDriverKey('generic-drawer');
              else if (selectedKind === 'PaymentTerminal') setDriverKey('pos-mock-terminal');
              else if (selectedKind === 'BarcodeScanner') setDriverKey('hid-keyboard');
            }}
            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
          >
            <option value="Printer">{l('DeviceKind.Printer', 'Yazıcı (Fiş / Mutfak)')}</option>
            <option value="CashDrawer">{l('DeviceKind.CashDrawer', 'Para Çekmecesi')}</option>
            <option value="PaymentTerminal">{l('DeviceKind.PaymentTerminal', 'Ödeme Terminali (POS / ÖKC)')}</option>
            <option value="BarcodeScanner">{l('DeviceKind.BarcodeScanner', 'Barkod Okuyucu')}</option>
          </select>
        </div>

        {/* Sürücü Anahtarı */}
        <div className="form-group">
          <label htmlFor="device-driver-key" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
            {l('DriverKey', 'Sürücü Anahtarı (DriverKey)')} *
          </label>
          <input
            id="device-driver-key"
            type="text"
            className="form-control"
            value={driverKey}
            onChange={(e) => setDriverKey(e.target.value)}
            placeholder="ör. escpos-network, escpos-usb, simulator"
            maxLength={64}
            required
            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontFamily: 'monospace' }}
          />
          <small style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block', marginTop: '0.25rem' }}>
            Kutunun LAN'ındaki cihaz adaptörünün anahtarıdır.
          </small>
        </div>

        {/* Bağlantı Bilgisi */}
        <div className="form-group">
          <label htmlFor="device-connection-info" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
            {l('ConnectionInfo', 'Bağlantı Bilgisi')}
          </label>
          <input
            id="device-connection-info"
            type="text"
            className="form-control"
            value={connectionInfo}
            onChange={(e) => setConnectionInfo(e.target.value)}
            placeholder="ör. 192.168.1.105:9100 veya COM3"
            maxLength={512}
            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
          />
          <small style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block', marginTop: '0.25rem' }}>
            {l('ConnectionInfoHint', 'IP:Port veya USB/COM bağlantı adresidir.')}
          </small>
        </div>

        {/* Güvenlik Bilgilendirmesi (ADR / Kapsam Dışı İlkesi) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            padding: '0.75rem',
            borderRadius: '6px',
            backgroundColor: 'var(--color-info-subtle, rgba(59, 130, 246, 0.08))',
            color: 'var(--color-info, #2563eb)',
            fontSize: '0.8rem',
            lineHeight: 1.4,
          }}
        >
          <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            {l(
              'DeviceSecretNotice',
              'Sağlayıcı sırları (ÖKC güvenlik anahtarları vb.) güvenlik nedeniyle bu ekranda gösterilmez veya tutulmaz; backend yalnızca donanım bağlantı bilgisini taşır.'
            )}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
            style={{ padding: '0.55rem 1rem', borderRadius: '6px', border: '1px solid var(--color-border)', cursor: 'pointer' }}
          >
            {l('Cancel', 'İptal')}
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{
              padding: '0.55rem 1.25rem',
              borderRadius: '6px',
              backgroundColor: 'var(--color-primary, #3b82f6)',
              color: '#fff',
              border: 'none',
              cursor: submitting ? 'not-allowed' : 'pointer',
              fontWeight: 600,
            }}
          >
            {submitting ? l('Saving', 'Kaydediliyor...') : isEdit ? l('Save', 'Kaydet') : l('Create', 'Oluştur')}
          </button>
        </div>
      </form>
    </Drawer>
  );
};

export default DeviceFormDrawer;
