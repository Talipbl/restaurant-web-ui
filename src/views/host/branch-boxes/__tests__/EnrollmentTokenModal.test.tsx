import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { EnrollmentTokenModal } from '../EnrollmentTokenModal';
import * as AbpContextModule from '../../../../context/AbpContext';

describe('EnrollmentTokenModal (FED-183)', () => {
  const tokenData = {
    branchBoxId: 'box-123',
    token: 'one-time-secret-token-abcdef',
    expiresAt: '2026-09-13T15:00:00Z',
  };

  const defaultProps = {
    isOpen: true,
    boxName: 'Kadıköy Kutu 1',
    tokenData,
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AbpContextModule, 'useLocalization').mockReturnValue({
      l: (key: string, defaultVal?: string) => defaultVal || key,
    } as any);
  });

  it('tokenı ve bir kez gösterilme uyarısını ekranda göstermelidir', () => {
    render(<EnrollmentTokenModal {...defaultProps} />);

    expect(screen.getByText('BranchBox Kurulum Tokenı')).toBeInTheDocument();
    expect(screen.getByText(/Önemli: Bu anahtar yalnızca bir kez gösterilir!/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('one-time-secret-token-abcdef')).toBeInTheDocument();
  });

  it('kapat butonuna basıldığında onClose çağrılmalıdır', () => {
    render(<EnrollmentTokenModal {...defaultProps} />);

    const closeBtn = screen.getByRole('button', { name: /Tokenı Kaydettim ve Pencereyi Kapat/i });
    fireEvent.click(closeBtn);

    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});
