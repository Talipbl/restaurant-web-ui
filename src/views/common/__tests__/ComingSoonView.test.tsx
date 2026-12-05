import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import ComingSoonView from '../ComingSoonView';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('ComingSoonView component', () => {
  it('renders default title and description when no props passed', () => {
    render(<ComingSoonView />);
    expect(screen.getByText('Bu Sayfa Yapım Aşamasında')).toBeInTheDocument();
    expect(screen.getByText('Genel Bakışa Dön')).toBeInTheDocument();
  });

  it('renders module badge when moduleName is provided', () => {
    render(<ComingSoonView moduleName="Raporlar & Analizler" />);
    expect(screen.getByText('Raporlar & Analizler')).toBeInTheDocument();
  });
});
