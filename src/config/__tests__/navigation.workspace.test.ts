import { describe, it, expect } from 'vitest';
import {
  getRouteWorkspaceGroup,
  ROUTE_REGISTRY,
  NAVIGATION_MODULES,
  OPERATIONAL_ROUTES,
  LOGISTICS_ROUTES,
  COMMON_ROUTES,
} from '../navigation';

describe('Navigation Workspace Groups', () => {
  it('correctly maps operational touch routes to operational group', () => {
    expect(getRouteWorkspaceGroup('/home')).toBe('operational');
    expect(getRouteWorkspaceGroup('/pos')).toBe('operational');
    expect(getRouteWorkspaceGroup('/tables')).toBe('operational');
    expect(getRouteWorkspaceGroup('/kds')).toBe('operational');
    expect(getRouteWorkspaceGroup('/orders')).toBe('operational');
    expect(getRouteWorkspaceGroup('/orders/123')).toBe('operational');
    expect(getRouteWorkspaceGroup('/cash-sessions')).toBe('operational');
  });

  it('correctly maps logistics and warehouse routes to logistics group', () => {
    expect(getRouteWorkspaceGroup('/goods-receipts')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/purchase-orders')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/supplier-returns')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/stock-counts')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/stock-transfers')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/suppliers')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/supplier-pricing')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/order-suggestions')).toBe('logistics');
    expect(getRouteWorkspaceGroup('/production-orders')).toBe('logistics');
  });

  it('correctly maps management and ERP back-office routes to management group', () => {
    expect(getRouteWorkspaceGroup('/dashboard')).toBe('management');
    expect(getRouteWorkspaceGroup('/daily-operations')).toBe('management');
    expect(getRouteWorkspaceGroup('/products')).toBe('management');
    expect(getRouteWorkspaceGroup('/categories')).toBe('management');
    expect(getRouteWorkspaceGroup('/recipes')).toBe('management');
    expect(getRouteWorkspaceGroup('/recipes/new')).toBe('management');
    expect(getRouteWorkspaceGroup('/reports/sales')).toBe('management');
    expect(getRouteWorkspaceGroup('/reports/cash-sessions')).toBe('management');
    expect(getRouteWorkspaceGroup('/settings')).toBe('management');
    expect(getRouteWorkspaceGroup('/admin/users')).toBe('management');
    expect(getRouteWorkspaceGroup('/host')).toBe('management');
    expect(getRouteWorkspaceGroup('/host/branch-boxes')).toBe('management');
  });

  it('defaults unknown or undefined routes to management group', () => {
    expect(getRouteWorkspaceGroup('/unknown-random-page')).toBe('management');
    expect(getRouteWorkspaceGroup('')).toBe('management');
  });

  it('correctly maps common routes (/profile, /403, /lock) to common group (FED-201)', () => {
    expect(getRouteWorkspaceGroup('/profile')).toBe('common');
    expect(getRouteWorkspaceGroup('/403')).toBe('common');
    expect(getRouteWorkspaceGroup('/lock')).toBe('common');
    expect(COMMON_ROUTES.has('/profile')).toBe(true);
    expect(COMMON_ROUTES.has('/403')).toBe(true);
    expect(COMMON_ROUTES.has('/lock')).toBe(true);
  });

  it('ensures all ROUTE_REGISTRY entries have a valid workspaceGroup', () => {
    for (const [path, meta] of Object.entries(ROUTE_REGISTRY)) {
      expect(meta.workspaceGroup, `Route ${path} should have workspaceGroup`).toBeDefined();
      expect(['operational', 'logistics', 'management', 'common']).toContain(meta.workspaceGroup);
    }
  });

  it('ensures all NAVIGATION_MODULES have a valid workspaceGroup', () => {
    for (const mod of NAVIGATION_MODULES) {
      expect(mod.workspaceGroup, `Module ${mod.id} should have workspaceGroup`).toBeDefined();
      expect(['operational', 'logistics', 'management']).toContain(mod.workspaceGroup);
    }
  });

  it('validates corrected route hierarchies and titles (FED-191)', () => {
    // /pos parentPath is /home
    expect(ROUTE_REGISTRY['/pos'].parentPath).toBe('/home');

    // /orders titleKey is OrdersList
    expect(ROUTE_REGISTRY['/orders'].titleKey).toBe('OrdersList');

    // /reports/cash-sessions parentPath is /reports
    expect(ROUTE_REGISTRY['/reports/cash-sessions'].parentPath).toBe('/reports');

    // /daily-operations belongs to management and points to /reports
    expect(ROUTE_REGISTRY['/daily-operations'].workspaceGroup).toBe('management');
    expect(ROUTE_REGISTRY['/daily-operations'].parentPath).toBe('/reports');
  });
});
