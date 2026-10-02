import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { BranchBoxRolloutStatusBadge } from '../BranchBoxRolloutStatusBadge';
import { BranchBoxRolloutStatus } from '../../../../../api/services/devices/branchBoxRolloutTypes';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('BranchBoxRolloutStatusBadge', () => {
  it('renders Draft status', () => {
    render(<BranchBoxRolloutStatusBadge status={BranchBoxRolloutStatus.Draft} />);
    expect(screen.getByText('Taslak')).toBeDefined();
  });

  it('renders Running status with animated indicator', () => {
    render(<BranchBoxRolloutStatusBadge status={BranchBoxRolloutStatus.Running} />);
    expect(screen.getByText('Dağıtılıyor')).toBeDefined();
  });

  it('renders Halted status with threshold label', () => {
    render(<BranchBoxRolloutStatusBadge status={BranchBoxRolloutStatus.Halted} />);
    expect(screen.getByText('Durduruldu (Eşik)')).toBeDefined();
  });

  it('renders Completed status', () => {
    render(<BranchBoxRolloutStatusBadge status={BranchBoxRolloutStatus.Completed} />);
    expect(screen.getByText('Tamamlandı')).toBeDefined();
  });
});
