import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import ForbiddenView from '../ForbiddenView';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('ForbiddenView (403 Component)', () => {
  it('renders default 403 title and action button', () => {
    render(<ForbiddenView />);
    expect(screen.getByText('403 - Yetkisiz Erişim')).toBeInTheDocument();
    expect(screen.getByText('Genel Bakışa Dön')).toBeInTheDocument();
  });

  it('renders required permission badge when provided', () => {
    render(<ForbiddenView requiredPermission="Admin.Users.Manage" />);
    expect(screen.getByText('Admin.Users.Manage')).toBeInTheDocument();
    expect(screen.getByText('Gerekli İzin:')).toBeInTheDocument();
  });
});
