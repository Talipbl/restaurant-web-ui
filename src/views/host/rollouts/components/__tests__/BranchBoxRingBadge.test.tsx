import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { BranchBoxRingBadge } from '../BranchBoxRingBadge';
import { BranchBoxRing } from '../../../../../api/services/devices/branchBoxRolloutTypes';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('BranchBoxRingBadge', () => {
  it('renders Canary ring badge correctly', () => {
    render(<BranchBoxRingBadge ring={BranchBoxRing.Canary} />);
    expect(screen.getByText('Kanarya')).toBeDefined();
  });

  it('renders Early ring badge correctly', () => {
    render(<BranchBoxRingBadge ring={BranchBoxRing.Early} />);
    expect(screen.getByText('Erken')).toBeDefined();
  });

  it('renders General ring badge by default or for General ring', () => {
    render(<BranchBoxRingBadge ring={BranchBoxRing.General} />);
    expect(screen.getByText('Genel')).toBeDefined();
  });

  it('handles click event when interactive is true', () => {
    const handleClick = vi.fn();
    render(
      <BranchBoxRingBadge
        ring={BranchBoxRing.Canary}
        interactive={true}
        onClick={handleClick}
      />
    );

    const badge = screen.getByRole('button');
    fireEvent.click(badge);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
