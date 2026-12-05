import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WorkspaceShell from '../WorkspaceShell';

let mockPathname = '/dashboard';

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (state: any) => any }) =>
    select({ location: { pathname: mockPathname } }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to, className, ...props }: any) => (
    <a href={to} className={className} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('../../Sidebar', () => ({
  default: () => <div data-testid="mock-sidebar">Sidebar</div>,
  Sidebar: () => <div data-testid="mock-sidebar">Sidebar</div>,
}));

vi.mock('../common/OrganizationUnitSelector', () => ({
  default: () => <div data-testid="mock-ou">OU Selector</div>,
}));

vi.mock('../common/LanguageSelector', () => ({
  default: () => <div data-testid="mock-lang">Lang Selector</div>,
}));

vi.mock('../common/ThemeToggle', () => ({
  default: () => <div data-testid="mock-theme">Theme Toggle</div>,
}));

vi.mock('../common/BranchConnectionBadge', () => ({
  BranchConnectionBadge: () => <div data-testid="mock-badge">Online</div>,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
  }),
}));

vi.mock('../../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: {
      id: '123',
      userName: 'admin',
      name: 'Admin',
      roles: ['admin'],
    },
  }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOuId: 'ou-1',
    isBranchSelected: true,
  }),
  RestaurantProvider: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('../../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    isOffline: false,
    isBranchUnreachable: false,
    state: 'online',
  }),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'light',
    effectiveTheme: 'light',
    setTheme: vi.fn(),
  }),
  ThemeProvider: ({ children }: any) => <div>{children}</div>,
}));

describe('WorkspaceShell Component', () => {
  beforeEach(() => {
    mockPathname = '/dashboard';
  });

  it('renders ManagementLayout for /dashboard without POS launch button or connection badge in top header', () => {
    mockPathname = '/dashboard';
    const { container } = render(
      <WorkspaceShell>
        <div data-testid="test-content">Dashboard Content</div>
      </WorkspaceShell>,
    );

    expect(screen.getByTestId('test-content')).toBeInTheDocument();
    expect(container.querySelector('.app-container')).toBeInTheDocument();
    expect(container.querySelector('.operational-shell')).not.toBeInTheDocument();
    expect(container.querySelector('.management-launch-pos-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mock-badge')).not.toBeInTheDocument();
  });

  it('renders OperationalLayout for /home operational home screen', () => {
    mockPathname = '/home';
    const { container } = render(
      <WorkspaceShell>
        <div data-testid="home-content">Home Content</div>
      </WorkspaceShell>,
    );

    expect(screen.getByTestId('home-content')).toBeInTheDocument();
    expect(container.querySelector('.operational-shell')).toBeInTheDocument();
    expect(container.querySelector('.operational-top-header')).toBeInTheDocument();
    expect(container.querySelector('.app-container')).not.toBeInTheDocument();
  });

  it('renders OperationalLayout for /pos and touch operational screens', () => {
    mockPathname = '/pos';
    const { container } = render(
      <WorkspaceShell>
        <div data-testid="pos-content">POS Terminal Content</div>
      </WorkspaceShell>,
    );

    expect(screen.getByTestId('pos-content')).toBeInTheDocument();
    expect(container.querySelector('.operational-shell')).toBeInTheDocument();
    expect(container.querySelector('.operational-top-header')).toBeInTheDocument();
    expect(container.querySelector('.app-container')).not.toBeInTheDocument();
  });

  it('renders OperationalLayout for /kds kitchen screen', () => {
    mockPathname = '/kds';
    const { container } = render(
      <WorkspaceShell>
        <div data-testid="kds-content">Kitchen Display Content</div>
      </WorkspaceShell>,
    );

    expect(screen.getByTestId('kds-content')).toBeInTheDocument();
    expect(container.querySelector('.operational-shell')).toBeInTheDocument();
  });

  it('renders LogisticsLayout for /goods-receipts procurement screen', () => {
    mockPathname = '/goods-receipts';
    const { container } = render(
      <WorkspaceShell>
        <div data-testid="receipts-content">Goods Receipts Content</div>
      </WorkspaceShell>,
    );

    expect(screen.getByTestId('receipts-content')).toBeInTheDocument();
    expect(container.querySelector('.logistics-shell')).toBeInTheDocument();
    expect(container.querySelector('.logistics-top-header')).toBeInTheDocument();
    expect(container.querySelector('.operational-shell')).not.toBeInTheDocument();
  });
});
