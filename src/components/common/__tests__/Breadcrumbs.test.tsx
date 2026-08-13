import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { getBreadcrumbItems } from '../../../config/navigation';

// Mock TanStack Router
vi.mock('@tanstack/react-router', () => ({
  useRouterState: (options?: { select?: (s: any) => any }) => {
    const mockState = { location: { pathname: '/products' } };
    return options?.select ? options.select(mockState) : mockState;
  },
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

// Mock AbpContext
vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

import Breadcrumbs from '../Breadcrumbs';

describe('Breadcrumbs & Navigation logic', () => {
  it('correctly resolves breadcrumb items for /products', () => {
    const items = getBreadcrumbItems('/products');
    expect(items).toHaveLength(3);
    expect(items[0].label).toBe('Ana Sayfa');
    expect(items[1].label).toBe('Ürün & Reçete Yönetimi');
    expect(items[2].label).toBe('Ürün - Fiyat Kataloğu');
  });

  it('renders breadcrumbs HTML structure correctly', () => {
    render(<Breadcrumbs />);
    expect(screen.getByText('Ana Sayfa')).toBeInTheDocument();
    expect(screen.getByText('Ürün & Reçete Yönetimi')).toBeInTheDocument();
    expect(screen.getByText('Ürün - Fiyat Kataloğu')).toBeInTheDocument();
  });
});
