import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Sidebar } from '../Sidebar';
import * as BranchConnectionContextModule from '../../context/BranchConnectionContext';

const { isGrantedMock } = vi.hoisted(() => ({
  isGrantedMock: vi.fn(() => true),
}));

// Mock TanStack Router
vi.mock('@tanstack/react-router', () => ({
  useRouterState: (options?: { select?: (s: any) => any }) => {
    const mockState = { location: { pathname: '/dashboard' } };
    return options?.select ? options.select(mockState) : mockState;
  },
  Link: ({ children, to, className, onClick, title, style }: any) => (
    <a href={to} className={className} onClick={onClick} title={title} style={style}>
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

const HOST_USER = { isAuthenticated: true, id: 'host-user' };
const TENANT_USER = {
  isAuthenticated: true,
  id: 'tenant-user',
  tenantId: 'tenant-1',
};

describe('Sidebar Component', () => {
  it('shows host management only to an authenticated host user', () => {
    const { rerender } = render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
        user={HOST_USER}
      />
    );

    expect(screen.getByText('Kiracı Yönetimi')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Kiracı Yönetimi'));
    expect(screen.getByText('Tenantlar')).toBeInTheDocument();

    rerender(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
        user={TENANT_USER}
      />
    );

    expect(screen.queryByText('Kiracı Yönetimi')).not.toBeInTheDocument();
    expect(screen.queryByText('Tenantlar')).not.toBeInTheDocument();
  });

  it('hides restaurant operations, POS/KDS shortcuts and the branch selector from the host', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
        user={HOST_USER}
      />
    );

    // Operasyonel modüller menüde olmamalı
    expect(screen.queryByText('Hızlı Satış & Masa Düzeni')).not.toBeInTheDocument();
    expect(screen.queryByText('Stok & Envanter Takibi')).not.toBeInTheDocument();
    expect(screen.queryByText('Mal Kabul & Satın Alma')).not.toBeInTheDocument();
    expect(screen.queryByText('Raporlar & Analizler')).not.toBeInTheDocument();

    // POS/KDS hızlı butonları ve şube seçici de host'ta render edilmemeli
    expect(screen.queryByText('Hızlı POS Satış')).not.toBeInTheDocument();
    expect(screen.queryByText('Mutfak Ekranı KDS')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ou-selector')).not.toBeInTheDocument();

    // Host kullanıcısında kilitleme butonu gösterilmez
    expect(screen.queryByText('Kilitle')).not.toBeInTheDocument();

    // Host alanı görünmeli
    expect(screen.getByText('Host Paneli')).toBeInTheDocument();
    expect(screen.getByText('Host Raporları')).toBeInTheDocument();
  });

  it('keeps the full operational menu for a tenant user', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
        user={TENANT_USER}
      />
    );

    expect(screen.getByText('Hızlı Satış & Masa Düzeni')).toBeInTheDocument();
    expect(screen.getByText('Hızlı POS Satış')).toBeInTheDocument();
    expect(screen.getAllByTestId('ou-selector').length).toBeGreaterThan(0);

    // Host alanı kiracıya kapalı
    expect(screen.queryByText('Host Paneli')).not.toBeInTheDocument();
    expect(screen.queryByText('Host Raporları')).not.toBeInTheDocument();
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

  it('çevrimdışı moddayken devre dışı ekranları pasif stilde göstermeli ve tıklamayı engellemelidir', () => {
    vi.spyOn(BranchConnectionContextModule, 'useBranchConnection').mockReturnValue({
      state: 'offline',
      boxStatus: null,
      isOnline: false,
      isSyncing: false,
      isOffline: true,
      isBranchUnreachable: false,
      isCatalogStale: false,
      pendingCount: 0,
      oldestPendingAgeSeconds: null,
      catalogVersion: null,
      catalogAgeSeconds: null,
      lastSyncSuccessAt: null,
      lastCheckedAt: new Date(),
      isChecking: false,
      refresh: vi.fn(),
    });

    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        user={TENANT_USER as any}
        isCollapsed={false}
      />
    );

    const dashboardLink = screen.getByRole('link', { name: /Genel Bakış/i });
    expect(dashboardLink).toHaveStyle({ opacity: '0.5', cursor: 'not-allowed' });
  });

  it('renders operational home and discount margin report subitem for tenant user', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        user={TENANT_USER}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
      />
    );

    // Operasyon Ana Ekranı menüde bulunmalı
    expect(screen.getByText('Operasyon Ana Ekranı')).toBeInTheDocument();

    // Raporlar modülünü tıkla
    const reportsBtn = screen.getByText('Raporlar & Analizler');
    fireEvent.click(reportsBtn);

    // İndirim & Kâr Marjı Raporu alt menüde görünmeli
    expect(screen.getByText('İndirim & Kâr Marjı Raporu')).toBeInTheDocument();
  });

  it('shows admin-overview (Yönetim Paneli) to host user under admin module', () => {
    render(
      <Sidebar
        isOpen={false}
        setIsOpen={vi.fn()}
        user={HOST_USER}
        isCollapsed={false}
        setIsCollapsed={vi.fn()}
      />
    );

    // Yönetim & Yetkiler modülü accordion'u aç
    const adminBtn = screen.getByText('Yönetim & Yetkiler');
    fireEvent.click(adminBtn);

    // Yönetim Paneli linki host'a görünmeli (üst badge ile birlikte en az 2 adet)
    expect(screen.getByRole('link', { name: /Yönetim Paneli/i })).toBeInTheDocument();
  });
});
