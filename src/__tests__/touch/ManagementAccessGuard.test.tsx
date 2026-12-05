import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProtectedLayoutContent } from '../../router';
import { PERMISSION_WORKSPACE_MANAGEMENT } from '../../config/navigation';

// Router Mock'ları
const mockNavigate = vi.fn();
let currentPathname = '/dashboard';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useRouterState: ({ select }: { select: (state: any) => any }) =>
      select({ location: { pathname: currentPathname } }),
    Outlet: () => <div data-testid="router-outlet">Router Outlet İçeriği</div>,
    Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a>,
  };
});

vi.mock('../../views/common/ForbiddenView', () => ({
  default: () => <div data-testid="forbidden-view">Forbidden View</div>,
}));

// Auth Snapshot Mock'u
let mockUser: any = null;
vi.mock('../../features/auth', () => ({
  useAuthSnapshot: () => ({
    user: mockUser,
  }),
}));

vi.mock('../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: mockUser,
  }),
}));

// Permission & ABP Mock'u
let userPermissions: string[] = [];
vi.mock('../../context/AbpContext', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    useLocalization: () => ({
      l: (key: string, def?: string) => def || key,
    }),
    usePermission: () => ({
      can: (perm: string) => userPermissions.includes(perm),
      isGranted: (perm: string) => userPermissions.includes(perm),
    }),
    useAbp: () => ({
      config: {
        currentUser: mockUser,
      },
    }),
  };
});

// Inactivity Auto Lock & Session Lock Mock'u
vi.mock('../../hooks/useInactivityAutoLock', () => ({
  useInactivityAutoLock: () => ({
    warningSecondsLeft: null,
    extendSession: vi.fn(),
  }),
}));

vi.mock('../../components/auth/SessionLockOverlay', () => ({
  SessionLockOverlay: () => null,
}));

// Workspace Shell Mock'u
vi.mock('../../components/layout/WorkspaceShell', () => ({
  WorkspaceShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="workspace-shell">{children}</div>
  ),
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="workspace-shell">{children}</div>
  ),
}));

// Restaurant Context Mock'u
vi.mock('../../context/RestaurantContext', () => ({
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="restaurant-provider">{children}</div>
  ),
  useRestaurant: () => ({
    isBranchSelected: true,
    currentOuId: 'ou-1',
  }),
}));

describe('Yönetim Girişi Koruması Testleri (FED-195: Management Access Guard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userPermissions = [];
  });

  describe('1. İzinsiz Kiracı Kullanıcısı Senaryosu', () => {
    beforeEach(() => {
      // Kiracı kullanıcısı (tenantId var, host değil) ve PERMISSION_WORKSPACE_MANAGEMENT izni YOK
      mockUser = {
        id: 'user-waiter',
        userName: 'garson_ahmet',
        tenantId: 'tenant-123',
        isAuthenticated: true,
      };
      userPermissions = ['Order.Orders.Create', 'Order.Tables.View'];
    });

    it('/dashboard yönetim rotasına doğrudan eriştiğinde otomatik /home yönlendirmesi tetiklenmeli ve içerik engellenmelidir', () => {
      currentPathname = '/dashboard';
      render(<ProtectedLayoutContent />);

      // /home rotasına yönlendirilmelidir
      expect(mockNavigate).toHaveBeenCalledWith({
        to: '/home',
        replace: true,
      });

      // İzinsiz durumda içerik render edilmemelidir
      expect(screen.queryByTestId('workspace-shell')).not.toBeInTheDocument();
    });

    it('/products yönetim rotasına doğrudan eriştiğinde de otomatik /home yönlendirmesi yapılmalıdır', () => {
      currentPathname = '/products';
      render(<ProtectedLayoutContent />);

      expect(mockNavigate).toHaveBeenCalledWith({
        to: '/home',
        replace: true,
      });

      expect(screen.queryByTestId('workspace-shell')).not.toBeInTheDocument();
    });

    it('/home veya /pos gibi operasyonel rotalara eriştiğinde yönlendirme yapılmamalı, içerik açılmalıdır', () => {
      currentPathname = '/home';
      render(<ProtectedLayoutContent />);

      // Yönlendirme tetiklenmemeli
      expect(mockNavigate).not.toHaveBeenCalled();

      // Çalışma alanı kabuğu render edilmelidir
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });

    it('/profile ortak rotasına eriştiğinde yönlendirme yapılmamalı, içerik açılmalıdır (FED-201)', () => {
      currentPathname = '/profile';
      render(<ProtectedLayoutContent />);

      // Ortak grup /profile için yönlendirme YAPILMAMALI
      expect(mockNavigate).not.toHaveBeenCalled();

      // Kabuk render edilmelidir
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });

    it('/403 ortak rotasına eriştiğinde yönlendirme yapılmamalı, içerik açılmalıdır (FED-201)', () => {
      currentPathname = '/403';
      render(<ProtectedLayoutContent />);

      // Ortak grup /403 için yönlendirme YAPILMAMALI
      expect(mockNavigate).not.toHaveBeenCalled();

      // Kabuk render edilmelidir
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });
  });

  describe('2. Yetkili Kiracı Kullanıcısı Senaryosu', () => {
    beforeEach(() => {
      // Kiracı müdürü: PERMISSION_WORKSPACE_MANAGEMENT iznine sahip
      mockUser = {
        id: 'user-manager',
        userName: 'mudur_mehmet',
        tenantId: 'tenant-123',
        isAuthenticated: true,
      };
      userPermissions = [PERMISSION_WORKSPACE_MANAGEMENT, 'Order.Orders.Create'];
    });

    it('/dashboard veya /products rotalarına eriştiğinde yönlendirme yapılmamalı ve yönetim kabuğu açılmalıdır', () => {
      currentPathname = '/dashboard';
      render(<ProtectedLayoutContent />);

      // Yönlendirme YAPILMAMALI
      expect(mockNavigate).not.toHaveBeenCalled();

      // Yönetim kabuğu görünür olmalıdır
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });
  });

  describe('3. Host (Sistem Yöneticisi) Kullanıcısı Senaryosu', () => {
    beforeEach(() => {
      // Host kullanıcısı (tenantId null, isAuthenticated true)
      mockUser = {
        id: 'user-host-admin',
        userName: 'admin',
        tenantId: null,
        isAuthenticated: true,
      };
      // Explicit yönetim izni atanmamış olsa dahi Host muafiyeti devreye girmelidir
      userPermissions = [];
    });

    it('Host kullanıcısı PERMISSION_WORKSPACE_MANAGEMENT izni olmasa dahi yönetim rotalarına doğrudan erişebilmelidir (Host Muafiyeti)', () => {
      currentPathname = '/dashboard';
      render(<ProtectedLayoutContent />);

      // Host için yönlendirme YAPILMAMALI
      expect(mockNavigate).not.toHaveBeenCalled();

      // Yönetim kabuğu açılmalıdır
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });
  });
});
