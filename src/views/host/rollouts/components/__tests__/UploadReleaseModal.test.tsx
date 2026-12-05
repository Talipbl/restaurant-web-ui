import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { UploadReleaseModal } from '../UploadReleaseModal';
import { branchBoxRolloutService } from '../../../../../api/services/devices/branchBoxRolloutService';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../../../api/services/devices/branchBoxRolloutService', () => ({
  branchBoxRolloutService: {
    uploadRelease: vi.fn(),
  },
  BranchBoxRolloutConsts: {
    MaxPackageBytes: 512 * 1024 * 1024,
  },
}));

describe('UploadReleaseModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not render when isOpen is false', () => {
    render(<UploadReleaseModal isOpen={false} onClose={vi.fn()} onSuccess={vi.fn()} />);
    expect(screen.queryByText('Yeni Sürüm Yükle')).toBeNull();
  });

  it('renders modal with drag and drop zone when isOpen is true', () => {
    render(<UploadReleaseModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />);
    expect(screen.getByText('Yeni Sürüm Yükle')).toBeDefined();
    expect(screen.getByText(/ZIP paketini buraya sürükleyin/)).toBeDefined();
    expect(screen.getByText('Güvenlik Zorunlu')).toBeDefined();
  });

  it('rejects non-zip files with an error message', () => {
    render(<UploadReleaseModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />);

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const txtFile = new File(['dummy'], 'update.txt', { type: 'text/plain' });

    fireEvent.change(input, { target: { files: [txtFile] } });
    expect(screen.getByText(/Yalnızca ZIP uzantılı/)).toBeDefined();
  });
});
