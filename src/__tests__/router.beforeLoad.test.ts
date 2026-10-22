import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requireWorkspaceManagementGuard } from '../router';
import { PERMISSION_WORKSPACE_MANAGEMENT } from '../config/navigation';

let mockConfig: any = {
  currentUser: {
    id: 'user-waiter',
    userName: 'garson_ahmet',
    tenantId: 'tenant-123',
    isAuthenticated: true,
  },
  auth: {
    grantedPolicies: {},
  },
};

vi.mock('../api/abpConfigService', () => ({
  fetchApplicationConfiguration: () => Promise.resolve(mockConfig),
}));

vi.mock('../api/queryClient', () => ({
  default: {
    fetchQuery: ({ queryFn }: any) => queryFn(),
  },
}));

describe('Router beforeLoad Management Guard (FED-201)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConfig = {
      currentUser: {
        id: 'user-waiter',
        userName: 'garson_ahmet',
        tenantId: 'tenant-123',
        isAuthenticated: true,
      },
      auth: {
        grantedPolicies: {},
      },
    };
  });

  describe('1. Yetkisiz Kiracı Kullanıcısı', () => {
    it('yönetim rotalarında (/dashboard, /products, /reports) rota yüklenmeden doğrudan /home yönlendirmesi fırlatmalıdır (beforeLoad)', async () => {
      // /dashboard
      let caughtError: any = null;
      try {
        await requireWorkspaceManagementGuard('/dashboard');
      } catch (err) {
        caughtError = err;
      }

      expect(caughtError).toBeDefined();
      expect(caughtError.options?.to).toBe('/home');

      // /products
      caughtError = null;
      try {
        await requireWorkspaceManagementGuard('/products');
      } catch (err) {
        caughtError = err;
      }

      expect(caughtError).toBeDefined();
      expect(caughtError.options?.to).toBe('/home');
    });

    it('/profile, /403 ve /lock ortak rotalarında yönlendirme fırlatılmamalıdır (FED-201 Ortak Grup)', async () => {
      // /profile
      await expect(requireWorkspaceManagementGuard('/profile')).resolves.toBeUndefined();

      // /403
      await expect(requireWorkspaceManagementGuard('/403')).resolves.toBeUndefined();

      // /lock
      await expect(requireWorkspaceManagementGuard('/lock')).resolves.toBeUndefined();
    });

    it('operasyonel (/home, /pos, /tables) ve lojistik (/goods-receipts) rotalarında yönlendirme fırlatılmamalıdır', async () => {
      await expect(requireWorkspaceManagementGuard('/home')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/pos')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/tables')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/goods-receipts')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/purchase-orders')).resolves.toBeUndefined();
    });
  });

  describe('2. Yetkili Kiracı Kullanıcısı', () => {
    it('Shared.Workspaces.Management iznine sahip kullanıcı yönetim rotalarına yönlendirme olmadan erişebilmelidir', async () => {
      mockConfig.auth.grantedPolicies[PERMISSION_WORKSPACE_MANAGEMENT] = true;

      await expect(requireWorkspaceManagementGuard('/dashboard')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/products')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/admin/users')).resolves.toBeUndefined();
    });
  });

  describe('3. Host Kullanıcısı', () => {
    it('Host kullanıcısı tenantId null iken yönetim kısıtlamasından muaf olmalıdır', async () => {
      mockConfig.currentUser.tenantId = null;
      mockConfig.auth.grantedPolicies = {}; // İzni yok

      await expect(requireWorkspaceManagementGuard('/dashboard')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/host')).resolves.toBeUndefined();
      await expect(requireWorkspaceManagementGuard('/products')).resolves.toBeUndefined();
    });
  });
});
