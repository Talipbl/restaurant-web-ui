import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EmergencyRevokeModal } from '../EmergencyRevokeModal';
import { hostBranchBoxService, type BranchBoxDto } from '../../../../api/services/devices/hostBranchBoxService';
import * as AbpContextModule from '../../../../context/AbpContext';

vi.mock('../../../../api/services/devices/hostBranchBoxService');

describe('EmergencyRevokeModal (FED-183)', () => {
  const mockBox: BranchBoxDto = {
    id: 'box-active-1',
    organizationUnitId: 'ou-1',
    organizationUnitName: 'Kadıköy Şubesi',
    name: 'Kasa Kutu 1',
    status: 'Active',
    isOnline: true,
    isCutoverLocked: false,
    isBranchAuthorityHeld: true,
    isRecoveryRequired: false,
    bootstrapRunAppliedSectionCount: 10,
    bootstrapRunAppliedRecordCount: 5000,
  };

  const defaultProps = {
    isOpen: true,
    box: mockBox,
    onClose: vi.fn(),
    onSuccess: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AbpContextModule, 'useLocalization').mockReturnValue({
      l: (key: string, defaultVal?: string) => defaultVal || key,
    } as any);
  });

  it('şubedeki satışın anında durmayacağına dair uyarıyı açıkça göstermelidir', () => {
    render(<EmergencyRevokeModal {...defaultProps} />);

    expect(screen.getByText(/DİKKAT: Şubedeki satış anında DURMAZ!/i)).toBeInTheDocument();
  });

  it('gerekçe yazılmadan ve onay kutusu işaretlenmeden işlem butonu devre dışı olmalıdır', () => {
    render(<EmergencyRevokeModal {...defaultProps} />);

    const submitBtn = screen.getByRole('button', { name: /Yetkiyi Acil İptal Et/i });
    expect(submitBtn).toBeDisabled();

    // Sadece gerekçe girildiğinde hâlâ disabled olmalı
    const textarea = screen.getByPlaceholderText(/Örn: Cihaz donanım arızası/i);
    fireEvent.change(textarea, { target: { value: 'Donanım arızası oluştu' } });
    expect(submitBtn).toBeDisabled();

    // Checkbox işaretlendiğinde buton aktifleşmeli
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(submitBtn).not.toBeDisabled();
  });

  it('form onaylandığında hostBranchBoxService.emergencyRevoke çağrılmalı ve başarıyla kapanmalıdır', async () => {
    vi.mocked(hostBranchBoxService.emergencyRevoke).mockResolvedValueOnce(mockBox);

    render(<EmergencyRevokeModal {...defaultProps} />);

    const textarea = screen.getByPlaceholderText(/Örn: Cihaz donanım arızası/i);
    fireEvent.change(textarea, { target: { value: 'Kritik disk arızası' } });

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    const submitBtn = screen.getByRole('button', { name: /Yetkiyi Acil İptal Et/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(hostBranchBoxService.emergencyRevoke).toHaveBeenCalledWith('box-active-1', {
        reason: 'Kritik disk arızası',
      });
      expect(defaultProps.onSuccess).toHaveBeenCalled();
      expect(defaultProps.onClose).toHaveBeenCalled();
    });
  });
});
