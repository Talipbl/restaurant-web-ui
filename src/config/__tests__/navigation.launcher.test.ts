import { describe, it, expect } from 'vitest';
import {
  OPERATIONAL_LAUNCHER_TILES,
  OPERATIONAL_ROUTES,
} from '../navigation';

describe('FED-192 OPERATIONAL_LAUNCHER_TILES Configuration', () => {
  it('defines all 6 required launcher tiles', () => {
    const tileIds = OPERATIONAL_LAUNCHER_TILES.map((t) => t.id);
    expect(tileIds).toEqual([
      'tables',
      'pos-takeaway',
      'pos-delivery',
      'kds',
      'orders',
      'cash-sessions',
    ]);
  });

  it('configures quick sale and delivery tiles with serviceType query params', () => {
    const takeaway = OPERATIONAL_LAUNCHER_TILES.find((t) => t.id === 'pos-takeaway');
    expect(takeaway).toBeDefined();
    expect(takeaway?.path).toBe('/pos?serviceType=TakeAway');
    expect(takeaway?.requiredPermission).toBe('Order.Orders.Create');

    const delivery = OPERATIONAL_LAUNCHER_TILES.find((t) => t.id === 'pos-delivery');
    expect(delivery).toBeDefined();
    expect(delivery?.path).toBe('/pos?serviceType=Delivery');
    expect(delivery?.requiredPermission).toBe('Order.Orders.Create');
  });

  it('restricts tables and cash sessions with appropriate permissions', () => {
    const tables = OPERATIONAL_LAUNCHER_TILES.find((t) => t.id === 'tables');
    expect(tables?.requiredPermission).toBe('Order.Tables.View');

    const cash = OPERATIONAL_LAUNCHER_TILES.find((t) => t.id === 'cash-sessions');
    expect(cash?.requiredPermission).toBe('Shared.CashSessions.View');
  });

  it('all target routes belong to OPERATIONAL_ROUTES', () => {
    for (const tile of OPERATIONAL_LAUNCHER_TILES) {
      const basePath = tile.path.split('?')[0];
      expect(OPERATIONAL_ROUTES.has(basePath)).toBe(true);
    }
  });

  it('all launcher tiles use single primary variant tone (FED-205)', () => {
    for (const tile of OPERATIONAL_LAUNCHER_TILES) {
      expect(tile.variant).toBe('primary');
    }
  });

  it('configures short default titles and dedicated titleKey identifiers (FED-205)', () => {
    const expectedTitles: Record<string, { titleKey: string; defaultTitle: string }> = {
      tables: { titleKey: 'TablesTileTitle', defaultTitle: 'Masalar' },
      'pos-takeaway': { titleKey: 'QuickSaleTileTitle', defaultTitle: 'Hızlı Satış' },
      'pos-delivery': { titleKey: 'DeliveryTileTitle', defaultTitle: 'Paket Sipariş' },
      kds: { titleKey: 'KdsTileTitle', defaultTitle: 'Mutfak' },
      orders: { titleKey: 'OrdersTileTitle', defaultTitle: 'Siparişler' },
      'cash-sessions': { titleKey: 'CashSessionsTileTitle', defaultTitle: 'Kasa' },
    };

    for (const tile of OPERATIONAL_LAUNCHER_TILES) {
      const expected = expectedTitles[tile.id];
      expect(expected).toBeDefined();
      expect(tile.titleKey).toBe(expected.titleKey);
      expect(tile.defaultTitle).toBe(expected.defaultTitle);
    }
  });
});
