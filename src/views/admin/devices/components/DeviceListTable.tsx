import React from 'react';
import {
  Printer,
  Archive,
  CreditCard,
  Barcode,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Edit2,
  Trash2,
  Power,
  Clock,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import type { DeviceDto, DeviceKind } from '../../../../api/services/devices/deviceTypes';
import { formatRelativeAge } from '../utils/deviceFormatters';

interface DeviceListTableProps {
  devices: DeviceDto[];
  loading?: boolean;
  onEdit: (device: DeviceDto) => void;
  onToggleStatus: (device: DeviceDto) => void;
  onDelete: (device: DeviceDto) => void;
  onTestCommand: (device: DeviceDto) => void;
}

export const DeviceListTable: React.FC<DeviceListTableProps> = ({
  devices,
  loading = false,
  onEdit,
  onToggleStatus,
  onDelete,
  onTestCommand,
}) => {
  const { l } = useLocalization();

  if (loading) {
    return (
      <div className="card animate-pulse" style={{ padding: '2rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--color-text-muted)' }}>{l('Loading', 'Yükleniyor...')}</p>
      </div>
    );
  }

  if (devices.length === 0) {
    return (
      <div
        className="card"
        style={{
          padding: '3rem 1.5rem',
          textAlign: 'center',
          color: 'var(--color-text-muted)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <Printer size={40} style={{ opacity: 0.4 }} />
        <h4 style={{ margin: 0, fontWeight: 600 }}>{l('NoDevicesFound', 'Bu şube kutusuna bağlı cihaz bulunamadı.')}</h4>
        <p style={{ margin: 0, fontSize: '0.85rem' }}>
          {l('AddDevicePrompt', 'Yazıcı, para çekmecesi veya ödeme terminali ekleyerek başlayabilirsiniz.')}
        </p>
      </div>
    );
  }

  const renderKindIcon = (kind: DeviceKind) => {
    switch (kind) {
      case 'Printer':
        return <Printer size={16} />;
      case 'CashDrawer':
        return <Archive size={16} />;
      case 'PaymentTerminal':
        return <CreditCard size={16} />;
      case 'BarcodeScanner':
        return <Barcode size={16} />;
      default:
        return <Printer size={16} />;
    }
  };

  const getKindLabel = (kind: DeviceKind) => {
    switch (kind) {
      case 'Printer':
        return l('DeviceKind.Printer', 'Yazıcı');
      case 'CashDrawer':
        return l('DeviceKind.CashDrawer', 'Para Çekmecesi');
      case 'PaymentTerminal':
        return l('DeviceKind.PaymentTerminal', 'Ödeme Terminali');
      case 'BarcodeScanner':
        return l('DeviceKind.BarcodeScanner', 'Barkod Okuyucu');
      default:
        return kind;
    }
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ overflowX: 'auto' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--color-bg-subtle)', borderBottom: '1px solid var(--color-border)' }}>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('DeviceName', 'Cihaz Adı')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('DeviceKind', 'Tür')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('DriverKey', 'Sürücü')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('ConnectionInfo', 'Bağlantı Bilgisi')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('HealthStatus', 'Sağlık')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('Status', 'Durum')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', textAlign: 'right' }}>
                {l('Actions', 'İşlemler')}
              </th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => {
              const healthAge = formatRelativeAge(device.lastHealthAt, l);
              return (
                <tr
                  key={device.id}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    opacity: device.isEnabled ? 1 : 0.6,
                    backgroundColor: device.isEnabled ? 'transparent' : 'var(--color-bg-subtle)',
                  }}
                >
                  <td style={{ padding: '0.85rem 1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '6px',
                          backgroundColor: 'var(--color-primary-subtle, rgba(59, 130, 246, 0.1))',
                          color: 'var(--color-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {renderKindIcon(device.kind)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{device.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          ID: {device.id.substring(0, 8)}...
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        backgroundColor: 'var(--color-bg-subtle)',
                        border: '1px solid var(--color-border)',
                        fontWeight: 500,
                      }}
                    >
                      {getKindLabel(device.kind)}
                    </span>
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', fontFamily: 'monospace' }}>
                    {device.driverKey}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                    {device.connectionInfo || '—'}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {device.lastReachable ? (
                          <span
                            title={l('DeviceReachable', 'Erişilebilir')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              color: 'var(--color-success, #16a34a)',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}
                          >
                            <CheckCircle2 size={13} /> {l('DeviceReachable', 'Erişilebilir')}
                          </span>
                        ) : (
                          <span
                            title={l('DeviceUnreachable', 'Erişilemiyor')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              color: 'var(--color-danger, #dc2626)',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}
                          >
                            <XCircle size={13} /> {l('DeviceUnreachable', 'Erişilemiyor')}
                          </span>
                        )}

                        {device.lastReachable && !device.lastReady && (
                          <span
                            title={device.lastHealthDetail || l('DeviceNotReady', 'Hazır Değil')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              color: 'var(--color-warning, #d97706)',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}
                          >
                            <AlertTriangle size={13} /> {l('DeviceNotReady', 'Hazır Değil')}
                          </span>
                        )}
                      </div>

                      {device.lastHealthAt && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={11} /> {healthAge.text}
                          {healthAge.isStale && (
                            <span
                              style={{
                                padding: '0.05rem 0.25rem',
                                fontSize: '0.65rem',
                                backgroundColor: 'var(--color-warning-subtle, rgba(234, 179, 8, 0.15))',
                                color: 'var(--color-warning, #d97706)',
                                borderRadius: '3px',
                              }}
                            >
                              {l('Stale', 'Bayat')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    {device.isEnabled ? (
                      <span
                        style={{
                          padding: '0.2rem 0.5rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          backgroundColor: 'var(--color-success-subtle, rgba(34, 197, 94, 0.12))',
                          color: 'var(--color-success, #16a34a)',
                        }}
                      >
                        {l('Active', 'Aktif')}
                      </span>
                    ) : (
                      <span
                        title={l('DeviceInactiveWarning', 'Cihaz pasif durumdadır ve yeni iş alamaz.')}
                        style={{
                          padding: '0.2rem 0.5rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          backgroundColor: 'var(--color-bg-muted, #f3f4f6)',
                          color: 'var(--color-text-muted, #6b7280)',
                        }}
                      >
                        {l('Passive', 'Pasif')}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      {/* Test Komutu Gönder Butonu (Pasif cihaz yeni iş alamaz kuralı) */}
                      <button
                        type="button"
                        className="btn-icon"
                        disabled={!device.isEnabled}
                        title={
                          device.isEnabled
                            ? l('SendTestCommand', 'Test Komutu Gönder')
                            : l('DeviceInactiveWarning', 'Cihaz pasif durumdadır ve yeni iş alamaz.')
                        }
                        onClick={() => onTestCommand(device)}
                        style={{
                          padding: '0.35rem 0.55rem',
                          borderRadius: '4px',
                          border: '1px solid var(--color-primary)',
                          backgroundColor: device.isEnabled ? 'var(--color-primary-subtle, rgba(59, 130, 246, 0.1))' : 'var(--color-bg-subtle)',
                          color: device.isEnabled ? 'var(--color-primary)' : 'var(--color-text-muted)',
                          cursor: device.isEnabled ? 'pointer' : 'not-allowed',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      >
                        <Play size={13} />
                        {l('Test', 'Test')}
                      </button>

                      <button
                        type="button"
                        className="btn-icon"
                        title={device.isEnabled ? l('Disable', 'Pasife Al') : l('Enable', 'Aktife Al')}
                        onClick={() => onToggleStatus(device)}
                        style={{
                          padding: '0.35rem',
                          borderRadius: '4px',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-bg-surface)',
                          cursor: 'pointer',
                        }}
                      >
                        <Power size={14} style={{ color: device.isEnabled ? 'var(--color-success)' : 'var(--color-text-muted)' }} />
                      </button>

                      <button
                        type="button"
                        className="btn-icon"
                        title={l('Edit', 'Düzenle')}
                        onClick={() => onEdit(device)}
                        style={{
                          padding: '0.35rem',
                          borderRadius: '4px',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-bg-surface)',
                          cursor: 'pointer',
                        }}
                      >
                        <Edit2 size={14} />
                      </button>

                      <button
                        type="button"
                        className="btn-icon"
                        title={l('Delete', 'Sil')}
                        onClick={() => onDelete(device)}
                        style={{
                          padding: '0.35rem',
                          borderRadius: '4px',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-bg-surface)',
                          cursor: 'pointer',
                          color: 'var(--color-danger, #dc2626)',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DeviceListTable;
