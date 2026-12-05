import React from 'react';
import { CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';

export interface PosAlertBannerProps {
  notification: { type: 'success' | 'error' | 'info'; message: string } | null;
  isCatalogStale?: boolean;
  catalogAgeSeconds?: number | null;
}

export const PosAlertBanner: React.FC<PosAlertBannerProps> = ({
  notification,
  isCatalogStale,
  catalogAgeSeconds,
}) => {
  const { l } = useLocalization();

  return (
    <>
      {/* Toast Bildirimi */}
      {notification && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.85rem 1.25rem',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
            backgroundColor:
              notification.type === 'success' ? '#065f46' : notification.type === 'error' ? '#991b1b' : '#0f172a',
            color: '#ffffff',
            fontSize: '0.875rem',
            fontWeight: 600,
          }}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 size={18} />
          ) : notification.type === 'error' ? (
            <AlertTriangle size={18} />
          ) : (
            <Sparkles size={18} />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Katalog Bayatlığı Uyarısı */}
      {isCatalogStale && (
        <div
          data-testid="pos-catalog-stale-alert"
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '12px',
            padding: '0.6rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            color: '#92400e',
            fontSize: '0.8rem',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0 }} />
            <span>
              {l(
                'CatalogStaleWarning',
                'Katalog güncel değil: Fiyat ve ürün bilgileri son indirilen şube kopyasından uygulanmaktadır. Satış kesintisiz devam eder.'
              )}
            </span>
          </div>
          {catalogAgeSeconds !== null && catalogAgeSeconds !== undefined && catalogAgeSeconds > 0 && (
            <span style={{ fontSize: '0.72rem', color: '#b45309', whiteSpace: 'nowrap' }}>
              {l('CatalogAge', 'Katalog Yaşı')}: {Math.floor(catalogAgeSeconds / 3600)} sa
            </span>
          )}
        </div>
      )}
    </>
  );
};

export default PosAlertBanner;
