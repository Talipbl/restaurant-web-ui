import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CutoverExecutionDrawer } from '../CutoverExecutionDrawer';
import { hostBranchBoxService, type BranchBoxDto } from '../../../../api/services/devices/hostBranchBoxService';
import * as AbpContextModule from '../../../../context/AbpContext';

vi.mock('../../../../api/services/devices/hostBranchBoxService');

describe('CutoverExecutionDrawer (FED-183)', () => {
  const mockBox: BranchBoxDto = {
    id: 'box-test-1',
    organizationUnitId: 'ou-1',
    organizationUnitName: 'Kadıköy Şubesi',
    tenantId: 'tenant-1',
    tenantName: 'Gusto Kadıköy',
    name: 'Kasa Kutu 1',
    status: 'Enrolled',
    isOnline: true,
    isCutoverLocked: false,
    isBranchAuthorityHeld: false,
    isRecoveryRequired: false,
    bootstrapRunAppliedSectionCount: 0,
    bootstrapRunAppliedRecordCount: 0,
    pendingCommandCount: 0,
  };

  const defaultProps = {
    isOpen: true,
    box: mockBox,
    onClose: vi.fn(),
    onRefresh: vi.fn(),
    onOpenAbortModal: vi.fn(),
    onOpenEmergencyRevokeModal: vi.fn(),
    onOpenCompleteRecoveryModal: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AbpContextModule, 'useLocalization').mockReturnValue({
      l: (key: string, defaultVal?: string) => defaultVal || key,
    } as any);
    vi.spyOn(AbpContextModule, 'usePermission').mockReturnValue({
      isGranted: vi.fn().mockReturnValue(true),
    } as any);
  });

  it('kiracı onayı YOKKEN Paketi Hazırla ve Aktive Et butonları devre dışı (disabled) olmalıdır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(null);

    render(<CutoverExecutionDrawer {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Kiracı Geçiş Onayı Durumu')).toBeInTheDocument();
      expect(screen.getByText('Onay Yok / Süresi Dolmuş')).toBeInTheDocument();
    });

    const prepareBtn = screen.getByRole('button', { name: /1\. Paketi Hazırla & Başlat/i });
    expect(prepareBtn).toBeDisabled();

    const activateBtn = screen.getByRole('button', { name: /2\. Şubeyi Aktive Et/i });
    expect(activateBtn).toBeDisabled();
  });

  it('kiracı onayı VARKEN ve Enrolled durumundayken Paketi Hazırla butonu aktif olmalıdır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce({
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-test-1',
      approvedByUserId: 'user-manager',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      isOpen: true,
    });

    render(<CutoverExecutionDrawer {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Kiracı Onayı Geçerli')).toBeInTheDocument();
    });

    const prepareBtn = screen.getByRole('button', { name: /1\. Paketi Hazırla & Başlat/i });
    expect(prepareBtn).not.toBeDisabled();

    // Hazırla butonuna basıldığında hostBranchBoxService.prepareBootstrap çağrılmalıdır
    vi.mocked(hostBranchBoxService.prepareBootstrap).mockResolvedValueOnce();
    fireEvent.click(prepareBtn);

    await waitFor(() => {
      expect(hostBranchBoxService.prepareBootstrap).toHaveBeenCalledWith('box-test-1');
    });
  });

  it('kutu Ready durumunda ve kiracı onayı varken Aktive Et butonu aktif olmalıdır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce({
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-test-1',
      approvedByUserId: 'user-manager',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      boundPackageId: 'pkg-ready-1',
      isOpen: true,
    });

    render(
      <CutoverExecutionDrawer
        {...defaultProps}
        box={{ ...mockBox, status: 'Ready' }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Kiracı Onayı Geçerli')).toBeInTheDocument();
    });

    const activateBtn = screen.getByRole('button', { name: /2\. Şubeyi Aktive Et/i });
    expect(activateBtn).not.toBeDisabled();

    vi.mocked(hostBranchBoxService.activate).mockResolvedValueOnce();
    fireEvent.click(activateBtn);

    await waitFor(() => {
      expect(hostBranchBoxService.activate).toHaveBeenCalledWith('box-test-1');
    });
  });

  it('kutu Active durumundayken Acil İptal Et butonu görünmeli ve modal açma fonksiyonunu tetiklemelidir', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(null);

    render(
      <CutoverExecutionDrawer
        {...defaultProps}
        box={{ ...mockBox, status: 'Active' }}
      />
    );

    const emergencyBtn = screen.getByRole('button', { name: /Aktif Yetkiyi Acil İptal Et/i });
    expect(emergencyBtn).toBeInTheDocument();

    fireEvent.click(emergencyBtn);
    expect(defaultProps.onOpenEmergencyRevokeModal).toHaveBeenCalled();
  });

  it('kutu RecoveryRequired durumundayken Kurtarmayı Tamamla butonu görünmeli ve modal açmalıdır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(null);

    render(
      <CutoverExecutionDrawer
        {...defaultProps}
        box={{ ...mockBox, status: 'RecoveryRequired', isRecoveryRequired: true }}
      />
    );

    const recoveryBtn = screen.getByRole('button', { name: /Kurtarmayı Onayla & Tamamla/i });
    expect(recoveryBtn).toBeInTheDocument();

    fireEvent.click(recoveryBtn);
    expect(defaultProps.onOpenCompleteRecoveryModal).toHaveBeenCalled();
  });

  it('(FED-186) Sistem Kimlik Bilgileri kartını ve kopyalanabilir ID rozetlerini render etmelidir', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(null);

    render(<CutoverExecutionDrawer {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Sistem Kimlik Bilgileri')).toBeInTheDocument();
      expect(screen.getByText('Kutu ID')).toBeInTheDocument();
      expect(screen.getByText('Kiracı ID')).toBeInTheDocument();
      expect(screen.getByText('Şube (OU) ID')).toBeInTheDocument();
      expect(screen.getByText('box-test-1')).toBeInTheDocument();
      expect(screen.getByText('tenant-1')).toBeInTheDocument();
      expect(screen.getByText('ou-1')).toBeInTheDocument();
    });
  });
});
