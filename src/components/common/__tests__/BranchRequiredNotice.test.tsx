import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import BranchRequiredNotice from '../BranchRequiredNotice';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOu: null,
    accessibleOus: [],
    isBranchSelected: false,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
  }),
}));

describe('BranchRequiredNotice component', () => {
  it('renders title and module badge when provided', () => {
    render(<BranchRequiredNotice moduleName="Mutfak Ekranı (KDS)" />);
    expect(screen.getByText('Mutfak Ekranı (KDS)')).toBeInTheDocument();
    expect(
      screen.getByText('Operasyon Yapabilmek İçin Aktif Şube Seçilmelidir')
    ).toBeInTheDocument();
  });
});
