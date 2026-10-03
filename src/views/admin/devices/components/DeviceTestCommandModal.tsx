import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCw,
  AlertTriangle,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { deviceService } from '../../../../api/services/devices/deviceService';
import type {
  DeviceDto,
  DeviceCommandType,
  DeviceCommandStatus,
  DeviceCommandDto,
} from '../../../../api/services/devices/deviceTypes';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface DeviceTestCommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  device: DeviceDto | null;
}

export const DeviceTestCommandModal: React.FC<DeviceTestCommandModalProps> = ({
  isOpen,
  onClose,
  device,
}) => {
  const { l } = useLocalization();

  // Cihaz türüne göre mantıklı varsayılan komut türü
  const getDefaultCommandType = (dev: DeviceDto | null): DeviceCommandType => {
    if (!dev) return 'Print';
    if (dev.kind === 'CashDrawer') return 'OpenCashDrawer';
    if (dev.kind === 'PaymentTerminal') return 'StartPayment';
    return 'Print';
  };

  const [commandType, setCommandType] = useState<DeviceCommandType>('Print');
  const [testPayload, setTestPayload] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Komut çalıştırma ve polling durumu
  const [currentCommand, setCurrentCommand] = useState<DeviceCommandDto | null>(null);
  const [polling, setPolling] = useState(false);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isOpen && device) {
      setCommandType(getDefaultCommandType(device));
      setTestPayload('');
      setCurrentCommand(null);
      setErrorMsg(null);
      setSubmitting(false);
      setPolling(false);
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [isOpen, device]);

  if (!isOpen || !device) return null;

  const handleStartTest = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setCurrentCommand(null);

    try {
      const res = await deviceService.sendTestCommand(device.id, {
        commandType,
        testPayload: testPayload.trim() || undefined,
      });

      setCurrentCommand(res);

      // Eğer komut anında Succeeded veya Failed değilse polling başlat
      if (res.status === 'Pending' || res.status === 'Claimed') {
        startPolling(res.id);
      }
    } catch (err: any) {
      const parsed = parseApiError(err, l('TestCommandFailedToSend', 'Test komutu gönderilemedi.'));
      setErrorMsg(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const startPolling = (commandId: string) => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }

    setPolling(true);
    let attempts = 0;
    const maxAttempts = 15; // 15 * 1.5s = ~22 saniye

    pollIntervalRef.current = setInterval(async () => {
      attempts++;
      try {
        const updated = await deviceService.getCommand(commandId);
        setCurrentCommand(updated);

        if (
          updated.status === 'Succeeded' ||
          updated.status === 'Failed' ||
          updated.status === 'DeadLettered' ||
          updated.status === 'Unknown' ||
          attempts >= maxAttempts
        ) {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
          setPolling(false);
        }
      } catch {
        if (attempts >= maxAttempts) {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
          setPolling(false);
        }
      }
    }, 1500);
  };

  const renderStatusBadge = (status: DeviceCommandStatus) => {
    switch (status) {
      case 'Pending':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '9999px',
              backgroundColor: 'var(--color-warning-subtle, rgba(234, 179, 8, 0.15))',
              color: 'var(--color-warning, #d97706)',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            <Clock size={15} /> {l('CommandPending', 'Kuyrukta Bekliyor')}
          </span>
        );
      case 'Claimed':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '9999px',
              backgroundColor: 'var(--color-info-subtle, rgba(59, 130, 246, 0.15))',
              color: 'var(--color-info, #2563eb)',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            <RotateCw size={15} className="animate-spin" /> {l('CommandClaimed', 'İşleniyor...')}
          </span>
        );
      case 'Succeeded':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '9999px',
              backgroundColor: 'var(--color-success-subtle, rgba(34, 197, 94, 0.15))',
              color: 'var(--color-success, #16a34a)',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            <CheckCircle2 size={15} /> {l('CommandSucceeded', 'Başarılı')}
          </span>
        );
      case 'Failed':
      case 'DeadLettered':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '9999px',
              backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.15))',
              color: 'var(--color-danger, #dc2626)',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            <XCircle size={15} /> {l('CommandFailed', 'Başarısız')}
          </span>
        );
      default:
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '9999px',
              backgroundColor: 'var(--color-bg-muted)',
              color: 'var(--color-text-muted)',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            <AlertTriangle size={15} /> {status}
          </span>
        );
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
        padding: '1rem',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '520px',
          padding: '1.5rem',
          backgroundColor: 'var(--color-bg-surface, #ffffff)',
          borderRadius: '8px',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <Play size={20} style={{ color: 'var(--color-primary)' }} />
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 600 }}>
            {l('TestCommandTitle', 'Cihaz Testi')}: {device.name}
          </h3>
        </div>

        <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
          {l('TestCommandSubtitle', 'Cihazın çalışırlığını ve haberleşmesini doğrulamak için test komutu gönderin.')}
        </p>

        {errorMsg && (
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '6px',
              backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.1))',
              color: 'var(--color-danger, #dc2626)',
              fontSize: '0.85rem',
              marginBottom: '1rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Komut Türü Seçimi */}
          <div className="form-group">
            <label htmlFor="test-command-type" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
              {l('CommandType', 'Test Komut Türü')}
            </label>
            <select
              id="test-command-type"
              className="form-control"
              value={commandType}
              disabled={submitting || polling}
              onChange={(e) => setCommandType(e.target.value as DeviceCommandType)}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
            >
              <option value="Print">{l('CommandType.Print', 'Test Fişi Yazdır (Print Test)')}</option>
              <option value="OpenCashDrawer">{l('CommandType.OpenCashDrawer', 'Çekmece Açma Testi (Drawer Kick)')}</option>
              <option value="StartPayment">{l('CommandType.StartPayment', 'Ödeme Terminali Sınaması (Simulated Payment)')}</option>
            </select>
          </div>

          {/* İsteğe bağlı Payload */}
          <div className="form-group">
            <label htmlFor="test-payload" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
              {l('TestPayload', 'Özel Test Metni (İsteğe bağlı)')}
            </label>
            <input
              id="test-payload"
              type="text"
              className="form-control"
              value={testPayload}
              disabled={submitting || polling}
              onChange={(e) => setTestPayload(e.target.value)}
              placeholder="ör. GUSTO TEST 123"
              maxLength={256}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
            />
          </div>

          {/* Çalıştırılan Komutun Canlı Durumu */}
          {currentCommand && (
            <div
              style={{
                marginTop: '0.5rem',
                padding: '1rem',
                borderRadius: '8px',
                backgroundColor: 'var(--color-bg-subtle, #f9fafb)',
                border: '1px solid var(--color-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                  {l('CommandStatus', 'Komut Durumu')}:
                </span>
                {renderStatusBadge(currentCommand.status)}
              </div>

              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Idempotency Key: <span style={{ fontFamily: 'monospace' }}>{currentCommand.idempotencyKey.substring(0, 16)}...</span>
              </div>

              {currentCommand.lastError && (
                <div
                  style={{
                    marginTop: '0.35rem',
                    padding: '0.5rem',
                    borderRadius: '4px',
                    backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.1))',
                    color: 'var(--color-danger, #dc2626)',
                    fontSize: '0.75rem',
                  }}
                >
                  <strong>{l('Error', 'Hata')}:</strong> {currentCommand.lastError}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{ padding: '0.55rem 1rem', borderRadius: '6px', border: '1px solid var(--color-border)', cursor: 'pointer' }}
          >
            {l('Close', 'Kapat')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStartTest}
            disabled={submitting || polling || !device.isEnabled}
            style={{
              padding: '0.55rem 1.25rem',
              borderRadius: '6px',
              backgroundColor: 'var(--color-primary, #3b82f6)',
              color: '#fff',
              border: 'none',
              cursor: submitting || polling || !device.isEnabled ? 'not-allowed' : 'pointer',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            {polling ? (
              <>
                <RotateCw size={14} className="animate-spin" />
                {l('Testing', 'Test Ediliyor...')}
              </>
            ) : submitting ? (
              l('Sending', 'Gönderiliyor...')
            ) : (
              <>
                <Play size={14} />
                {l('RunTest', 'Testi Başlat')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeviceTestCommandModal;
