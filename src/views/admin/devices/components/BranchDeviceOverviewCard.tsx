import React from 'react';
import {
  HardDrive,
  Radio,
  Clock,
  Layers,
  Monitor,
  AlertTriangle,
  Info,
  Server,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import type { BranchBoxDto } from '../../../../api/services/devices/branchBoxService';
import { formatRelativeAge } from '../utils/deviceFormatters';
import BranchBoxStatusBadge from '../../branch-boxes/components/BranchBoxStatusBadge';

interface BranchDeviceOverviewCardProps {
  box: BranchBoxDto | null;
  loading?: boolean;
}

export const BranchDeviceOverviewCard: React.FC<BranchDeviceOverviewCardProps> = ({
  box,
  loading = false,
}) => {
  const { l } = useLocalization();

  if (loading) {
    return (
      <div className="card animate-pulse" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ height: '20px', width: '200px', backgroundColor: 'var(--color-bg-muted)', borderRadius: '4px', marginBottom: '1rem' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ height: '50px', backgroundColor: 'var(--color-bg-muted)', borderRadius: '4px' }} />
          ))}
        </div>
      </div>
    );
  }

  if (!box) {
    return null;
  }

  const heartbeatAge = formatRelativeAge(box.lastSeenAt, l);

  return (
    <div
      className="card"
      style={{
        padding: '1.25rem',
        marginBottom: '1.5rem',
        borderLeft: box.isOnline ? '4px solid var(--color-success)' : '4px solid var(--color-primary)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--color-border)',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-primary-subtle, rgba(59, 130, 246, 0.1))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}
          >
            <HardDrive size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>{box.name}</h3>
              <BranchBoxStatusBadge status={box.status} />
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
              {box.organizationUnitName || l('ActiveBranch', 'Aktif Şube')}
            </div>
          </div>
        </div>

        {/* UX Kuralı: Çevrimdışı olmak bozuk olmak değildir */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {box.isOnline ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                backgroundColor: 'var(--color-success-subtle, rgba(34, 197, 94, 0.12))',
                color: 'var(--color-success)',
              }}
            >
              <Radio size={14} className="animate-pulse" />
              {l('BoxIsOnline', 'Çevrimiçi (Bulut Bağlantısı Açık)')}
            </span>
          ) : (
            <span
              title={l(
                'BoxIsOfflineInfo',
                'Çevrimdışı (Bulut bağlantısı yok, yerel satış devam ediyor)'
              )}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                backgroundColor: 'var(--color-info-subtle, rgba(59, 130, 246, 0.12))',
                color: 'var(--color-info, #2563eb)',
              }}
            >
              <Info size={14} />
              {l('BoxIsOfflineInfo', 'Çevrimdışı (Yerel Satış Aktif)')}
            </span>
          )}
        </div>
      </div>

      {/* Metrikler Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Son Heartbeat & Yaş */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <Clock size={16} style={{ color: 'var(--color-text-muted)', marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              {l('LastHeartbeat', 'Son Görülme')}
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '2px' }}>
              {heartbeatAge.text}
              {heartbeatAge.isStale && (
                <span
                  style={{
                    marginLeft: '0.4rem',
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
          </div>
        </div>

        {/* Kutu Sürümü & OS */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <Server size={16} style={{ color: 'var(--color-text-muted)', marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              {l('ReportedVersion', 'Kutu Sürümü')}
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '2px' }}>
              {box.reportedVersion || 'v1.0.0'}
              {box.operatingSystem && (
                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginLeft: '0.35rem' }}>
                  ({box.operatingSystem})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Kuyruk Derinliği */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <Layers size={16} style={{ color: 'var(--color-text-muted)', marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              {l('QueueDepth', 'Komut Kuyruğu Derinliği')}
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '2px' }}>
              {box.pendingCommandCount ?? 0} {l('Item', 'adet')}
            </div>
          </div>
        </div>

        {/* Donanım Terminal Sayısı */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <Monitor size={16} style={{ color: 'var(--color-text-muted)', marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              {l('TerminalsTab', 'Terminaller')}
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '2px' }}>
              {box.lastTerminalCount ?? 0} {l('Active', 'Aktif')}
            </div>
          </div>
        </div>
      </div>

      {/* Son Hata Özeti varsa */}
      {box.bootstrapFailureCode && (
        <div
          style={{
            marginTop: '1rem',
            padding: '0.75rem',
            borderRadius: '6px',
            backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.1))',
            color: 'var(--color-danger, #dc2626)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.85rem',
          }}
        >
          <AlertTriangle size={16} />
          <span>
            <strong>{l('LastErrorSummary', 'Son Hata')}:</strong> {box.bootstrapFailureCode}
          </span>
        </div>
      )}
    </div>
  );
};

export default BranchDeviceOverviewCard;
