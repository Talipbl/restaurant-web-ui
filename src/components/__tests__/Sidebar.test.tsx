import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Sidebar } from '../Sidebar';

const { isGrantedMock } = vi.hoisted(() => ({
  isGrantedMock: vi.fn(() => true),
}));

// Mock TanStack Router
vi.mock('@tanstack/react-router', () => ({
  useRouterState: (options?: { select?: (s: any) => any }) => {
    const mockState = { location: { pathname: '/dashboard' } };
    return options?.select ? options.select(mockState) : mockState;
  },
  Link: ({ children, to, className, onClick, title }: any) => (
    <a href={to} className={className} onClick={onClick} title={title}>
      {children}
    </a>
  ),
}));

// Mock AbpContext
vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: isGrantedMock,
  }),
}));

// Mock OrganizationUnitSelector
vi.mock('../common/OrganizationUnitSelector', () => ({
  default: () => <div data-testid="ou-selector">Şube Seçici</div>,
}));

// Mock LanguageSelector
vi.mock('../common/LanguageSelector', () => ({
  default: () => <div data-testid="lang-selector">TR</div>,
}));

// Mock QuickAccessMenu
vi.mock('../common/QuickAccessMenu', () => ({
  default: () => <div data-testid="quick-access-menu">Hızlı Erişim</div>,
}));

// Mock RestaurantContext
vi.mock('../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
    isBranchSelected: true,
  }),
}));

describe('Sidebar Component', () => {
  it('shows host management only to an authenticated host user', () => {
    const { rerender } = render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
        user={{ isAuthenticated: true, id: 'host-user' }}
      />
    );

    expect(screen.getByText('Host Yönetimi')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Host Yönetimi'));
    expect(screen.getByText('Tenantlar')).toBeInTheDocument();

    rerender(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
        user={{
          isAuthenticated: true,
          id: 'tenant-user',
          tenantId: 'tenant-1',
        }}
      />
    );

    expect(screen.queryByText('Host Yönetimi')).not.toBeInTheDocument();
    expect(screen.queryByText('Tenantlar')).not.toBeInTheDocument();
  });

  it('renders expanded sidebar correctly with labels and quick actions', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
      />
    );

    const sidebar = screen.getByTestId('app-sidebar');
    expect(sidebar).toBeInTheDocument();
    expect(sidebar).not.toHaveClass('collapsed');

    // Should render logo text
    expect(screen.getAllByText('ERP').length).toBeGreaterThan(0);

    // Should render quick actions text
    expect(screen.getByText('Hızlı POS Satış')).toBeInTheDocument();
    expect(screen.getByText('Mutfak Ekranı KDS')).toBeInTheDocument();
  });

  it('renders collapsed sidebar in icon-only mode', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={true}
        setIsCollapsed={vi.fn()}
      />
    );

    const sidebar = screen.getByTestId('app-sidebar');
    expect(sidebar).toHaveClass('collapsed');
    expect(sidebar).not.toHaveClass('hover-expanded');

    // In collapsed mode, quick action text spans should not be present
    expect(screen.queryByText('Hızlı POS Satış')).not.toBeInTheDocument();
    expect(screen.queryByText('Mutfak Ekranı KDS')).not.toBeInTheDocument();

    // Top menu items should have sidebar-item-collapsed links
    const collapsedLinks = sidebar.querySelectorAll('.sidebar-item-collapsed');
    expect(collapsedLinks.length).toBeGreaterThan(0);
  });

  it('temporarily expands on mouse hover and collapses on mouse leave when collapsed', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={true}
        setIsCollapsed={vi.fn()}
      />
    );

    const sidebar = screen.getByTestId('app-sidebar');
    expect(sidebar).toHaveClass('collapsed');
    expect(sidebar).not.toHaveClass('hover-expanded');

    // Hover mouse over sidebar
    fireEvent.mouseEnter(sidebar);

    expect(sidebar).toHaveClass('hover-expanded');
    expect(screen.getByText('Hızlı POS Satış')).toBeInTheDocument();
    expect(screen.getByText('Mutfak Ekranı KDS')).toBeInTheDocument();

    // Leave mouse from sidebar
    fireEvent.mouseLeave(sidebar);

    expect(sidebar).not.toHaveClass('hover-expanded');
    expect(screen.queryByText('Hızlı POS Satış')).not.toBeInTheDocument();
  });

  it('calls setIsCollapsed when collapse/expand button is clicked', () => {
    const setIsCollapsedMock = vi.fn();
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={setIsCollapsedMock}
      />
    );

    const collapseBtn = screen.getByLabelText('Collapse sidebar');
    fireEvent.click(collapseBtn);

    expect(setIsCollapsedMock).toHaveBeenCalledTimes(1);
  });
});
