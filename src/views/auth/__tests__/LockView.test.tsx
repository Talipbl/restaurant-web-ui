import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LockView from '../LockView';
import { sessionLockService } from '../../../api/services';
import { logout } from '../../../auth/authService';
import { setSessionLocked } from '../../../state/sessionLockStore';

const mockCycleThemeMode = vi.fn();
let mockEffectiveTheme = 'dark';
let mockThemeMode = 'dark';

// Mock dependencies
vi.mock('../../../api/services', () => ({
  sessionLockService: {
    unlock: vi.fn(),
  },
}));

vi.mock('../../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: {
      profile: {
        name: 'Kaan Arslan',
        role: 'Kıdemli Garson',
      },
    },
  }),
  logout: vi.fn(),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({
    themeMode: mockThemeMode,
    effectiveTheme: mockEffectiveTheme,
    cycleThemeMode: mockCycleThemeMode,
    setThemeMode: vi.fn(),
  }),
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, fallback: string) => fallback,
  }),
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

describe('LockView Component (POS Kiosk Lock Screen)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEffectiveTheme = 'dark';
    mockThemeMode = 'dark';
    setSessionLocked(true);
  });

  it('renders GustoERP branding, active staff card, live indicators, and numeric keypad', () => {
    render(<LockView />);

    // Branding GustoERP
    expect(screen.getAllByText('Gusto').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('ERP').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Sistem Aktif')).toBeInTheDocument();
    expect(screen.getByText('Ağ Bağlı')).toBeInTheDocument();

    // Active Staff
    expect(screen.getByText('AKTİF PERSONEL')).toBeInTheDocument();
    expect(screen.getByText('Kaan Arslan')).toBeInTheDocument();
    expect(screen.getByText('Kıdemli Garson')).toBeInTheDocument();

    // Keypad numbers 0-9 and action buttons
    for (let i = 0; i <= 9; i++) {
      expect(screen.getByRole('button', { name: String(i) })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'TEMİZLE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sil' })).toBeInTheDocument();

    // Prominent Logout button
    expect(screen.getByRole('button', { name: /Çıkış Yap/i })).toBeInTheDocument();
  });

  it('cycles theme when theme toggle button is clicked', () => {
    render(<LockView />);
    const themeBtn = screen.getByRole('button', { name: /Koyu/i });
    fireEvent.click(themeBtn);
    expect(mockCycleThemeMode).toHaveBeenCalled();
  });

  it('allows entering 4 digits and automatically calls sessionLockService.unlock', async () => {
    vi.mocked(sessionLockService.unlock).mockResolvedValueOnce({} as any);
    const onUnlocked = vi.fn();

    render(<LockView onUnlocked={onUnlocked} />);

    // Click 1, 2, 3, 4
    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.click(screen.getByRole('button', { name: '4' }));

    await waitFor(() => {
      expect(sessionLockService.unlock).toHaveBeenCalledWith('1234');
      expect(onUnlocked).toHaveBeenCalled();
    });
  });

  it('clears pin when TEMİZLE button is clicked', () => {
    render(<LockView />);

    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.click(screen.getByRole('button', { name: '6' }));

    const clearButton = screen.getByRole('button', { name: 'TEMİZLE' });
    expect(clearButton).not.toBeDisabled();

    fireEvent.click(clearButton);
    expect(clearButton).toBeDisabled();
  });

  it('removes last digit when backspace button is clicked', () => {
    render(<LockView />);

    fireEvent.click(screen.getByRole('button', { name: '7' }));
    fireEvent.click(screen.getByRole('button', { name: '8' }));

    const backspaceButton = screen.getByRole('button', { name: 'Sil' });
    fireEvent.click(backspaceButton);

    // After deleting 1 digit, 1 digit remains so backspace is still enabled
    expect(backspaceButton).not.toBeDisabled();
    fireEvent.click(backspaceButton);

    // After deleting last digit, backspace is disabled
    expect(backspaceButton).toBeDisabled();
  });

  it('calls logout when Çıkış Yap button is clicked', () => {
    render(<LockView />);
    const logoutBtn = screen.getByRole('button', { name: /Çıkış Yap/i });
    fireEvent.click(logoutBtn);
    expect(logout).toHaveBeenCalled();
  });

  it('displays error message on incorrect PIN attempt', async () => {
    vi.mocked(sessionLockService.unlock).mockRejectedValueOnce({
      message: 'Hatalı PIN kodu.',
    });

    render(<LockView />);

    fireEvent.click(screen.getByRole('button', { name: '9' }));
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    fireEvent.click(screen.getByRole('button', { name: '9' }));

    await waitFor(() => {
      expect(screen.getByText('Hatalı PIN kodu.')).toBeInTheDocument();
    });
  });
});
