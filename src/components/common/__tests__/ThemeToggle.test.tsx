import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ThemeToggle from '../ThemeToggle';

const mockCycleThemeMode = vi.fn();
let mockThemeMode = 'light';
let mockEffectiveTheme = 'light';

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({
    themeMode: mockThemeMode,
    effectiveTheme: mockEffectiveTheme,
    cycleThemeMode: mockCycleThemeMode,
  }),
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('ThemeToggle Component', () => {
  it('renders correctly and cycles theme mode on click', () => {
    render(<ThemeToggle />);
    const button = screen.getByRole('button', { name: /Toggle Theme/i });
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(mockCycleThemeMode).toHaveBeenCalledTimes(1);
  });
});
