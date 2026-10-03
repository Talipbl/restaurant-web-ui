import React from 'react';
import {
  Monitor,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Power,
  Edit2,
  Trash2,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import type { HardwareTerminalDto } from '../../../../api/services/devices/deviceTypes';
import { formatRelativeAge } from '../utils/deviceFormatters';

interface HardwareTerminalTableProps {
  terminals: HardwareTerminalDto[];
  loading?: boolean;
  onEdit: (terminal: HardwareTerminalDto) => void;
  onToggleStatus: (terminal: HardwareTerminalDto) => void;
  onDelete: (terminal: HardwareTerminalDto) => void;
}

export const HardwareTerminalTable: React.FC<HardwareTerminalTableProps> = ({
  terminals,
  loading = false,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const { l } = useLocalization();

  if (loading) {
    return (
      <div className="card animate-pulse" style={{ padding: '2rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--color-text-muted)' }}>{l('Loading', 'Yükleniyor...')}</p>
      </div>
    );
  }

  if (terminals.length === 0) {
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
        <Monitor size={40} style={{ opacity: 0.4 }} />
        <h4 style={{ margin: 0, fontWeight: 600 }}>{l('NoTerminalsFound', 'Bu şube kutusuna bağlı terminal bulunamadı.')}</h4>
        <p style={{ margin: 0, fontSize: '0.85rem' }}>
          {l('AddTerminalPrompt', 'Yeni bir kasa bilgisayarı veya tablet ekleyerek başlayabilirsiniz.')}
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ overflowX: 'auto' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--color-bg-subtle)', borderBottom: '1px solid var(--color-border)' }}>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('TerminalName', 'Terminal Adı')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('LastHeartbeat', 'Son Görülme')}
              </th>
              <th style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {l('ClockSkew', 'Saat Sapması')}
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
            {terminals.map((terminal) => {
              const seenAge = formatRelativeAge(terminal.lastSeenAt, l);
              return (
                <tr
                  key={terminal.id}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    opacity: terminal.isEnabled ? 1 : 0.6,
                    backgroundColor: terminal.isEnabled ? 'transparent' : 'var(--color-bg-subtle)',
                  }}
                >
                  <td style={{ padding: '0.85rem 1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <Monitor size={18} style={{ color: 'var(--color-primary)' }} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{terminal.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          ID: {terminal.id.substring(0, 8)}...
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Clock size={14} style={{ color: 'var(--color-text-muted)' }} />
                      <span>{seenAge.text}</span>
                      {seenAge.isStale && (
                        <span
                          style={{
                            padding: '0.1rem 0.35rem',
                            fontSize: '0.7rem',
                            backgroundColor: 'var(--color-warning-subtle, rgba(234, 179, 8, 0.15))',
                            color: 'var(--color-warning, #d97706)',
                            borderRadius: '4px',
                          }}
                        >
                          {l('Stale', 'Bayat')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem' }}>
                    {terminal.isClockSkewed ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.12))',
                          color: 'var(--color-danger, #dc2626)',
                        }}
                      >
                        <AlertTriangle size={13} />
                        {l('ClockSkewWarning', 'Saat Sapması Yüksek!')}
                        {terminal.lastClockSkewMilliseconds != null && (
                          <span>({terminal.lastClockSkewMilliseconds} ms)</span>
                        )}
                      </span>
                    ) : (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          backgroundColor: 'var(--color-success-subtle, rgba(34, 197, 94, 0.12))',
                          color: 'var(--color-success, #16a34a)',
                        }}
                      >
                        <CheckCircle2 size={13} />
                        {l('ClockSkewNormal', 'Saat Senkronize')}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    {terminal.isEnabled ? (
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
                      <button
                        type="button"
                        className="btn-icon"
                        title={terminal.isEnabled ? l('Disable', 'Pasife Al') : l('Enable', 'Aktife Al')}
                        onClick={() => onToggleStatus(terminal)}
                        style={{
                          padding: '0.35rem',
                          borderRadius: '4px',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-bg-surface)',
                          cursor: 'pointer',
                        }}
                      >
                        <Power size={14} style={{ color: terminal.isEnabled ? 'var(--color-success)' : 'var(--color-text-muted)' }} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title={l('Edit', 'Düzenle')}
                        onClick={() => onEdit(terminal)}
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
                        onClick={() => onDelete(terminal)}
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

export default HardwareTerminalTable;
