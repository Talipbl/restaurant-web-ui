import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { BranchBoxSoftwareUpdateStateBadge } from '../BranchBoxSoftwareUpdateStateBadge';
import { BranchBoxSoftwareUpdateState } from '../../../../../api/services/devices/branchBoxRolloutTypes';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('BranchBoxSoftwareUpdateStateBadge', () => {
  it('renders Pending state', () => {
    render(<BranchBoxSoftwareUpdateStateBadge state={BranchBoxSoftwareUpdateState.Pending} />);
    expect(screen.getByText('Bekliyor')).toBeDefined();
  });

  it('renders Downloading state', () => {
    render(<BranchBoxSoftwareUpdateStateBadge state={BranchBoxSoftwareUpdateState.Downloading} />);
    expect(screen.getByText('İndiriliyor')).toBeDefined();
  });

  it('renders Healthy state', () => {
    render(<BranchBoxSoftwareUpdateStateBadge state={BranchBoxSoftwareUpdateState.Healthy} />);
    expect(screen.getByText('Sağlıklı')).toBeDefined();
  });

  it('renders RolledBack state', () => {
    render(<BranchBoxSoftwareUpdateStateBadge state={BranchBoxSoftwareUpdateState.RolledBack} />);
    expect(screen.getByText('Geri Alındı')).toBeDefined();
  });

  it('renders Blocked state', () => {
    render(<BranchBoxSoftwareUpdateStateBadge state={BranchBoxSoftwareUpdateState.Blocked} />);
    expect(screen.getByText('Engellendi')).toBeDefined();
  });
});
