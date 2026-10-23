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

  const openApproval = {
    id: 'auth-1',
    organizationUnitId: 'ou-1',
    branchBoxId: 'box-test-1',
    approvedByUserId: 'user-manager',
    approvedAt: '2026-09-12T10:00:00Z',
    expiresAt: '2026-09-13T10:00:00Z',
    isOpen: true,
  };

  const satisfiedReadiness = {
    openOrderCount: 0,
    openCashSessionCount: 0,
    isBusinessDayOpen: false,
    boxStatus: 'Enrolled',
    saleEnabledProductCount: 12,
    insufficientStockProductCount: 0,
    blockers: [],
    isSatisfied: true,
  };

  it('tek "Geçişi Başlat" eylemi vardır; kiracı onayı yokken devre dışıdır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(null);

    render(<CutoverExecutionDrawer {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Onay Yok / Süresi Dolmuş')).toBeInTheDocument();
    });

    expect(screen.getByTestId('start-cutover-button')).toBeDisabled();
    expect(screen.queryByText(/Paketi Hazırla/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Şubeyi Aktive Et/i)).not.toBeInTheDocument();
  });

  it('onay varken ve hazırlık kartı engelsizken Geçişi Başlat geçiş ucunu çağırır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(openApproval);
    vi.mocked(hostBranchBoxService.getReadiness).mockResolvedValueOnce(satisfiedReadiness as any);
    vi.mocked(hostBranchBoxService.startCutover).mockResolvedValueOnce({ step: 1, packageId: 'pkg-1' });

    render(<CutoverExecutionDrawer {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Kiracı Onayı Geçerli')).toBeInTheDocument();
      expect(screen.getByTestId('start-cutover-button')).not.toBeDisabled();
    });

    fireEvent.click(screen.getByTestId('start-cutover-button'));

    await waitFor(() => {
      expect(hostBranchBoxService.startCutover).toHaveBeenCalledWith('box-test-1');
    });
  });

  it('hazırlık kartında engel varken Geçişi Başlat devre dışıdır', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce(openApproval);
    vi.mocked(hostBranchBoxService.getReadiness).mockResolvedValueOnce({
      ...satisfiedReadiness,
      saleEnabledProductCount: 0,
      blockers: ['NoSaleEnabledProducts'],
      isSatisfied: false,
    } as any);

    render(<CutoverExecutionDrawer {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByTestId('readiness-products')).toHaveAttribute('data-state', 'rose');
    });
    expect(screen.getByTestId('start-cutover-button')).toBeDisabled();
  });

  it('Ready kutuda kendiliğinden aktivasyonun hata sebebi görünür ve düğme aktivasyonu yeniden dener', async () => {
    vi.mocked(hostBranchBoxService.getOpenCutoverAuthorization).mockResolvedValueOnce({
      ...openApproval,
      boundPackageId: 'pkg-ready-1',
    });
    vi.mocked(hostBranchBoxService.startCutover).mockResolvedValueOnce({ step: 2 });

    render(
      <CutoverExecutionDrawer
        {...defaultProps}
        box={{ ...mockBox, status: 'Ready', bootstrapFailureCode: 'Devices:BranchBox:RecoveryRequired' }}
      />
    );

    expect(screen.getByTestId('activation-failure')).toHaveTextContent('Devices:BranchBox:RecoveryRequired');
    const retry = screen.getByRole('button', { name: /Aktivasyonu Yeniden Dene/i });
    expect(retry).not.toBeDisabled();

    fireEvent.click(retry);

    await waitFor(() => {
      expect(hostBranchBoxService.startCutover).toHaveBeenCalledWith('box-test-1');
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
