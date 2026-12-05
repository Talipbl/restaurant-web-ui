import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import QuickAccessMenu from '../QuickAccessMenu';

const mockNavigate = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, def?: string) => def || _key,
  }),
}));

vi.mock('../../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: { id: 'u-1', tenantId: 'tenant-1', isAuthenticated: true },
  }),
}));

describe('QuickAccessMenu component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders trigger button in closed state by default', () => {
    render(<QuickAccessMenu />);
    const trigger = screen.getByRole('button', { name: 'Hızlı Erişim' });
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens popup with 4 square quick access tiles when clicked', () => {
    render(<QuickAccessMenu />);
    const trigger = screen.getByRole('button', { name: 'Hızlı Erişim' });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByText('Hızlı Satış')).toBeInTheDocument();
    expect(screen.getByText('Masa Düzeni')).toBeInTheDocument();
    expect(screen.getByText('Mutfak Ekranı')).toBeInTheDocument();
    expect(screen.getByText('Günlük Operasyon')).toBeInTheDocument();
  });

  it('navigates to selected route and closes menu when tile is clicked', () => {
    render(<QuickAccessMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Hızlı Erişim' }));

    const posTile = screen.getByText('Hızlı Satış');
    fireEvent.click(posTile);

    expect(mockNavigate).toHaveBeenCalledWith({ to: '/pos' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes menu when Escape key is pressed', () => {
    render(<QuickAccessMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Hızlı Erişim' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
