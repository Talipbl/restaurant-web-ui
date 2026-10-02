import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import BranchBoxStatusBadge from '../components/BranchBoxStatusBadge';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, fallback: string) => fallback,
  }),
}));

describe('BranchBoxStatusBadge', () => {
  it('renders Pending status badge correctly', () => {
    render(<BranchBoxStatusBadge status="Pending" />);
    expect(screen.getByText('Kurulum Bekliyor')).toBeInTheDocument();
  });

  it('renders Enrolled status badge correctly', () => {
    render(<BranchBoxStatusBadge status="Enrolled" />);
    expect(screen.getByText('Bağlandı (Aktarıma Hazır)')).toBeInTheDocument();
  });

  it('renders Syncing status badge correctly', () => {
    render(<BranchBoxStatusBadge status="Syncing" />);
    expect(screen.getByText('Aktarım Sürüyor')).toBeInTheDocument();
  });

  it('renders Ready status badge correctly', () => {
    render(<BranchBoxStatusBadge status="Ready" />);
    expect(screen.getByText('Aktarım Tamamlandı (Hazır)')).toBeInTheDocument();
  });

  it('renders Active status badge correctly', () => {
    render(<BranchBoxStatusBadge status="Active" />);
    expect(screen.getByText('Aktif (Yetkili)')).toBeInTheDocument();
  });

  it('renders Failed status badge correctly', () => {
    render(<BranchBoxStatusBadge status="Failed" />);
    expect(screen.getByText('Aktarım Başarısız')).toBeInTheDocument();
  });

  it('renders RecoveryRequired status badge correctly', () => {
    render(<BranchBoxStatusBadge status="RecoveryRequired" />);
    expect(screen.getByText('Kurtarma Gerekli')).toBeInTheDocument();
  });
});
