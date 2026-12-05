import { describe, it, expect } from 'vitest';
import {
  NAVIGATION_MODULES,
  ROUTE_REGISTRY,
  OFFLINE_FULL_CAPABILITY_ROUTES,
  isRouteSupportedOffline,
} from '../navigation';

describe('FED-180 Çevrimdışı Yetenek Matrisi (Offline Capability Matrix)', () => {
  it('tüm ROUTE_REGISTRY rotaları eksiksiz olarak offlineCapability taşımalıdır', () => {
    const routeKeys = Object.keys(ROUTE_REGISTRY);
    expect(routeKeys.length).toBeGreaterThan(0);

    for (const [path, meta] of Object.entries(ROUTE_REGISTRY)) {
      expect(meta.offlineCapability, `Rota ${path} için offlineCapability tanımlı olmalı`).toBeDefined();
      expect(['full', 'disabled']).toContain(meta.offlineCapability);

      if (meta.offlineCapability === 'disabled') {
        expect(
          meta.offlineDisabledReasonKey,
          `Devre dışı rota ${path} için offlineDisabledReasonKey tanımlı olmalı`
        ).toBe('OfflineRequiresInternet');
      }
    }
  });

  it('yalnızca satış kapsamındaki rotalar "full" çevrimdışı yeteneğe sahip olmalıdır', () => {
    const expectedFullRoutes = ['/pos', '/tables', '/orders', '/orders/$id', '/kds', '/cash-sessions'];

    for (const route of expectedFullRoutes) {
      const meta = ROUTE_REGISTRY[route];
      expect(meta, `Satış rotası ${route} ROUTE_REGISTRY içinde bulunmalı`).toBeDefined();
      expect(meta?.offlineCapability).toBe('full');
      expect(isRouteSupportedOffline(route)).toBe(true);
    }
  });

  it('raporlar, yönetim ve operasyon rotaları çevrimdışı devre dışı ("disabled") olmalıdır', () => {
    const disabledRoutes = [
      '/dashboard',
      '/daily-operations',
      '/reports/day-end',
      '/reports/sales',
      '/reports/cash-sessions',
      '/products',
      '/categories',
      '/recipes',
      '/ingredients',
      '/suppliers',
      '/admin/users',
      '/admin/roles',
      '/admin/sync-exceptions',
    ];

    for (const route of disabledRoutes) {
      const meta = ROUTE_REGISTRY[route];
      expect(meta, `Rota ${route} ROUTE_REGISTRY içinde bulunmalı`).toBeDefined();
      expect(meta?.offlineCapability).toBe('disabled');
      expect(meta?.offlineDisabledReasonKey).toBe('OfflineRequiresInternet');
      expect(isRouteSupportedOffline(route)).toBe(false);
    }
  });

  it('tüm NAVIGATION_MODULES alt öğeleri ve bağımsız modülleri offlineCapability taşımalıdır', () => {
    for (const mod of NAVIGATION_MODULES) {
      if (mod.subItems && mod.subItems.length > 0) {
        for (const sub of mod.subItems) {
          expect(sub.offlineCapability, `Menü alt öğesi ${sub.id} (${sub.path}) için offlineCapability tanımlı olmalı`).toBeDefined();
          expect(['full', 'disabled']).toContain(sub.offlineCapability);
        }
      } else if (mod.path) {
        expect(mod.offlineCapability, `Modül ${mod.id} (${mod.path}) için offlineCapability tanımlı olmalı`).toBeDefined();
        expect(['full', 'disabled']).toContain(mod.offlineCapability);
      }
    }
  });
});
