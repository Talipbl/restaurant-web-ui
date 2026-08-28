import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import OrganizationUnitSelector from '../OrganizationUnitSelector';

const mockSelectBranch = vi.fn();
const mockClearBranch = vi.fn();

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: { id: 'u-1', tenantId: 'tenant-1', isAuthenticated: true },
  }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOu: { id: 'ou-1', displayName: 'Nişantaşı Merkez' },
    accessibleOus: [
      { id: 'ou-1', displayName: 'Nişantaşı Merkez' },
      { id: 'ou-2', displayName: 'Kadıköy Şubesi' },
    ],
    isBranchSelected: true,
    selectBranch: mockSelectBranch,
    clearBranch: mockClearBranch,
  }),
}));

describe('OrganizationUnitSelector Component', () => {
  it('renders selected branch name', () => {
    render(<OrganizationUnitSelector variant="navbar" />);
    expect(screen.getByText('Nişantaşı Merkez')).toBeInTheDocument();
  });

  it('opens dropdown menu on click', () => {
    render(<OrganizationUnitSelector variant="navbar" />);
    const button = screen.getByRole('button', { name: /Nişantaşı Merkez/i });
    fireEvent.click(button);

    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
  });
});
