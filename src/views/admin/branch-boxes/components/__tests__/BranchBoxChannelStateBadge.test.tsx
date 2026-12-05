import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import {
  BranchBoxChannelStateBadge,
  FullResyncRequiredBadge,
} from '../BranchBoxChannelStateBadge';
import { BranchBoxChannelState } from '../../../../../api/services/devices/branchBoxChannelHealthTypes';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, fallback?: string) => fallback || _key,
  }),
}));

describe('BranchBoxChannelStateBadge', () => {
  it('renders Healthy state correctly', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.Healthy} />);
    expect(screen.getByText('Sağlıklı')).toBeInTheDocument();
  });

  it('renders CatchingUp state correctly', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.CatchingUp} />);
    expect(screen.getByText('Yetişiyor')).toBeInTheDocument();
  });

  it('renders Stale state correctly', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.Stale} />);
    expect(screen.getByText('Bayat')).toBeInTheDocument();
  });

  it('renders Failed state correctly', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.Failed} />);
    expect(screen.getByText('Hatalı')).toBeInTheDocument();
  });

  it('renders Blocked state correctly', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.Blocked} />);
    expect(screen.getByText('Müdahale Gerekiyor')).toBeInTheDocument();
  });

  it('renders Unknown state correctly', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.Unknown} />);
    expect(screen.getByText('Bilinmiyor')).toBeInTheDocument();
  });

  it('renders Kiracıda Kapalı when isDisabled is true', () => {
    render(<BranchBoxChannelStateBadge state={BranchBoxChannelState.Unknown} isDisabled={true} />);
    expect(screen.getByText('Kiracıda Kapalı')).toBeInTheDocument();
    expect(screen.getByTestId('channel-state-badge-disabled')).toBeInTheDocument();
  });
});

describe('FullResyncRequiredBadge', () => {
  it('renders FullResyncRequired alert badge', () => {
    render(<FullResyncRequiredBadge />);
    expect(screen.getByText('Tam Eşitleme Gerekli')).toBeInTheDocument();
    expect(screen.getByTestId('full-resync-required-badge')).toBeInTheDocument();
  });
});
