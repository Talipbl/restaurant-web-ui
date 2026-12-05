import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DeviceSettingsSheet from '../components/DeviceSettingsSheet';

const mockChangeLanguage = vi.fn().mockResolvedValue(undefined);
const mockSetThemeMode = vi.fn();

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
    currentLanguage: 'tr',
    changeLanguage: mockChangeLanguage,
  }),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({ themeMode: 'light', setThemeMode: mockSetThemeMode }),
}));

describe('DeviceSettingsSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('marks the current language and theme as selected', () => {
    render(<DeviceSettingsSheet isOpen onClose={vi.fn()} />);

    expect(screen.getByTestId('device-language-tr')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('device-language-en')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('device-theme-light')).toHaveAttribute('aria-pressed', 'true');
  });

  it('changes the language without leaving the operational shell', () => {
    render(<DeviceSettingsSheet isOpen onClose={vi.fn()} />);

    fireEvent.click(screen.getByTestId('device-language-en'));

    expect(mockChangeLanguage).toHaveBeenCalledWith('en');
  });

  it('changes the theme mode', () => {
    render(<DeviceSettingsSheet isOpen onClose={vi.fn()} />);

    fireEvent.click(screen.getByTestId('device-theme-dark'));

    expect(mockSetThemeMode).toHaveBeenCalledWith('dark');
  });
});
