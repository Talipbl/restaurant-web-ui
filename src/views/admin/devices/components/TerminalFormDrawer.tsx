import React, { useState, useEffect } from 'react';
import { useLocalization } from '../../../../context/AbpContext';
import { Drawer } from '../../../../components/common/Drawer';
import type {
  HardwareTerminalDto,
  CreateHardwareTerminalDto,
  UpdateHardwareTerminalDto,
} from '../../../../api/services/devices/deviceTypes';

interface TerminalFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  terminal: HardwareTerminalDto | null;
  branchBoxId: string;
  organizationUnitId: string;
  onSave: (input: CreateHardwareTerminalDto | UpdateHardwareTerminalDto, isEdit: boolean) => Promise<void>;
}

export const TerminalFormDrawer: React.FC<TerminalFormDrawerProps> = ({
  isOpen,
  onClose,
  terminal,
  branchBoxId,
  organizationUnitId,
  onSave,
}) => {
  const { l } = useLocalization();
  const isEdit = Boolean(terminal);

  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (terminal) {
      setName(terminal.name || '');
    } else {
      setName('');
    }
    setErrorMsg(null);
  }, [terminal, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg(l('NameRequired', 'Terminal adı zorunludur.'));
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (isEdit) {
        const updateInput: UpdateHardwareTerminalDto = {
          name: name.trim(),
        };
        await onSave(updateInput, true);
      } else {
        const createInput: CreateHardwareTerminalDto = {
          organizationUnitId,
          branchBoxId,
          name: name.trim(),
        };
        await onSave(createInput, false);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || l('SaveFailed', 'Terminal kaydedilirken bir hata oluştu.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? l('EditTerminal', 'Terminali Düzenle') : l('AddTerminal', 'Yeni Terminal Ekle')}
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

        <div className="form-group">
          <label htmlFor="terminal-name" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500, fontSize: '0.85rem' }}>
            {l('TerminalName', 'Terminal Adı')} *
          </label>
          <input
            id="terminal-name"
            type="text"
            className="form-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ör. Kasa 1 (Dokunmatik POS)"
            maxLength={128}
            required
            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
          />
          <small style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block', marginTop: '0.25rem' }}>
            Kutunun LAN ağındaki kasa bilgisayarı veya servis tabletini tanımlar.
          </small>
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

export default TerminalFormDrawer;
