import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  PERMISSION_WORKSPACE_MANAGEMENT,
  getRouteWorkspaceGroup,
} from '../config/navigation';

// Mock Router & Navigation
let mockPathname = '/dashboard';
const mockNavigate = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (state: any) => any }) =>
    select({ location: { pathname: mockPathname } }),
  useNavigate: () => mockNavigate,
  Outlet: () => <div data-testid="mock-outlet">Mock Outlet</div>,
}));

let mockUser: any = { isAuthenticated: true, tenantId: 'tenant-1', roles: ['admin'] };
let mockCanManage = true;
let mockIsHost = false;

vi.mock('../auth/authService', () => ({
  useAuthSnapshot: () => ({ user: mockUser }),
}));

vi.mock('../auth/hostAuthorization', async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    isHostUser: () => mockIsHost,
  };
});

vi.mock('../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    can: (perm: string) => {
      if (perm === PERMISSION_WORKSPACE_MANAGEMENT) {
        return mockCanManage;
      }
      return true;
    },
    isGranted: (perm: string) => {
      if (perm === PERMISSION_WORKSPACE_MANAGEMENT) {
        return mockCanManage;
      }
      return true;
    },
  }),
}));

vi.mock('../context/RestaurantContext', () => ({
  RestaurantProvider: ({ children }: any) => <div data-testid="restaurant-provider">{children}</div>,
}));

vi.mock('../hooks/useInactivityAutoLock', () => ({
  useInactivityAutoLock: () => ({
    warningSecondsLeft: 0,
    extendSession: vi.fn(),
  }),
}));

vi.mock('../components/common/SessionLockOverlay', () => ({
  default: () => null,
}));

vi.mock('../components/layout/WorkspaceShell', () => ({
  default: ({ children }: any) => <div data-testid="workspace-shell">{children}</div>,
}));

vi.mock('../views/common/ForbiddenView', () => ({
  default: () => <div data-testid="forbidden-view">Forbidden</div>,
}));

import { useRouterState, useNavigate, Outlet } from '@tanstack/react-router';
import { useAuthSnapshot } from '../auth/authService';
import { isHostUser } from '../auth/hostAuthorization';
import { useLocalization, usePermission } from '../context/AbpContext';
import { RestaurantProvider } from '../context/RestaurantContext';
import WorkspaceShell from '../components/layout/WorkspaceShell';
import ForbiddenView from '../views/common/ForbiddenView';

// Test edilecek layout mantığını simüle eden bileşen
const MockProtectedLayoutContent: React.FC = () => {
  const { user } = useAuthSnapshot();
  const { l } = useLocalization();
  const { can } = usePermission();

  const pathname = useRouterState({ select: (s: any) => s.location.pathname }) as unknown as string;
  const navigate = useNavigate();

  const isHost = isHostUser(user);
  const isManagementWorkspace = getRouteWorkspaceGroup(pathname) === 'management';
  const hasManagementPermission = can(PERMISSION_WORKSPACE_MANAGEMENT);

  React.useEffect(() => {
    if (isManagementWorkspace && !isHost && !hasManagementPermission) {
      navigate({ to: '/home', replace: true });
    }
  }, [isManagementWorkspace, isHost, hasManagementPermission, navigate]);

  if (isManagementWorkspace && !isHost && !hasManagementPermission) {
    return null;
  }

  return (
    <RestaurantProvider>
      <WorkspaceShell>
        <Outlet />
      </WorkspaceShell>
    </RestaurantProvider>
  );
};

describe('Router Workspace Management Protection (FED-190)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname = '/dashboard';
    mockUser = { isAuthenticated: true, tenantId: 'tenant-1', roles: ['admin'] };
    mockCanManage = true;
    mockIsHost = false;
  });

  it('allows access to /dashboard when user has Shared.Workspaces.Management permission', () => {
    mockPathname = '/dashboard';
    mockCanManage = true;
    mockIsHost = false;

    render(<MockProtectedLayoutContent />);

    expect(screen.getByTestId('mock-outlet')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('redirects unauthorized tenant user from management routes (/dashboard, /products) to /home', () => {
    mockPathname = '/dashboard';
    mockCanManage = false;
    mockIsHost = false;

    const { container } = render(<MockProtectedLayoutContent />);

    expect(mockNavigate).toHaveBeenCalledWith({ to: '/home', replace: true });
    expect(screen.queryByTestId('mock-outlet')).not.toBeInTheDocument();
  });

  it('allows host user to access management routes regardless of tenant permission', () => {
    mockPathname = '/host';
    mockCanManage = false;
    mockIsHost = true;

    render(<MockProtectedLayoutContent />);

    expect(screen.getByTestId('mock-outlet')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('allows unauthorized user to access operational routes (/home, /pos, /tables) without redirection', () => {
    mockPathname = '/pos';
    mockCanManage = false;
    mockIsHost = false;

    render(<MockProtectedLayoutContent />);

    expect(screen.getByTestId('mock-outlet')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('allows unauthorized user to access common routes (/profile, /403) without redirection (FED-201)', () => {
    mockCanManage = false;
    mockIsHost = false;

    // /profile
    mockPathname = '/profile';
    const { unmount } = render(<MockProtectedLayoutContent />);
    expect(screen.getByTestId('mock-outlet')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
    unmount();

    // /403
    mockPathname = '/403';
    render(<MockProtectedLayoutContent />);
    expect(screen.getByTestId('mock-outlet')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
