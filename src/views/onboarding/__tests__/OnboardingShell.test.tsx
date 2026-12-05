import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import OnboardingShell from '../OnboardingShell';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
    currentLanguage: 'tr',
    changeLanguage: vi.fn(),
  }),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({
    themeMode: 'dark',
    effectiveTheme: 'dark',
    cycleThemeMode: vi.fn(),
  }),
}));

describe('OnboardingShell Component', () => {
  it('renders title, subtitle, language selector and theme toggle in header', () => {
    render(
      <OnboardingShell title="İlk kurulum" subtitle="Test İşletmesi">
        <div>Adım İçeriği</div>
      </OnboardingShell>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'İlk kurulum' })).toBeInTheDocument();
    expect(screen.getByText('Test İşletmesi')).toBeInTheDocument();
    expect(screen.getByText('Adım İçeriği')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Türkçe/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Toggle Theme/i })).toBeInTheDocument();
  });
});
