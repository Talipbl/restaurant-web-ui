import { describe, expect, it } from 'vitest';
import {
  NAVIGATION_MODULES,
  ROUTE_REGISTRY,
  isVisibleInCurrentEnvironment,
  type NavSubItem,
} from '../navigation';

/**
 * Menünün ŞUBE KUTUSU kapsamıyla tutarlılığı.
 *
 * Kutunun HTTP yüzeyi beyaz listeyle sınırlıdır; listede olmayan bir uç kutu çevrimiçiyken bile
 * 404 döner. Menüde o sayfayı göstermek, şube personelini "Kayıt Bulunamadı" veren bir ekrana
 * götürmek demektir — sahada tam olarak bu yaşandı (13 ekran).
 *
 * Aşağıdaki liste ile `navigation.ts` birlikte güncellenmek zorunda: biri değişip diğeri
 * unutulduğunda bu test düşer.
 */

/** Kutuda karşılığı OLMAYAN yollar. Kaynak: `BranchBoxOptions` beyaz listesi. */
const CLOUD_ONLY_PATHS = [
  '/settings',
  '/settings/business-profile',
  '/profile',
  '/reports/sales',
  '/reports/hourly-sales-density',
  '/reports/kitchen-performance',
  '/supplier-pricing',
  '/order-suggestions',
  '/admin',
  '/admin/users',
  '/admin/roles',
  '/admin/organization-units',
  '/admin/sync-exceptions',
  '/admin/branch-boxes',
  // Bu iki rapor bulut dilimindedir ve bu BİLİNÇLİ bir karardır: CashSessionReportController
  // "çevrimdışı kasa açma/kapama akışı rapor bağlantısından bağımsız kalır" diye yazıyor,
  // gün sonu raporu da yalnız bulutta yayınlanıyor (bkz. REST-331).
  '/reports/day-end',
  '/reports/cash-sessions',
];

/**
 * Kutuda ÇALIŞMASI gereken, satış ve operasyonun çekirdeği olan yollar. Bunlara kazara
 * `availableInBox: false` konması şubeyi satış yapamaz hâle getirir.
 */
const BOX_CRITICAL_PATHS = [
  '/pos',
  '/tables',
  '/orders',
  '/kds',
  '/cash-sessions',
  '/daily-operations',
  '/products',
  '/menus',
  '/campaigns',
  '/recipes',
];

function collectSubItems(): NavSubItem[] {
  return NAVIGATION_MODULES.flatMap((mod) => mod.subItems ?? []);
}

describe('isVisibleInCurrentEnvironment', () => {
  it('bulutta her şeyi gösterir', () => {
    expect(isVisibleInCurrentEnvironment(false, false)).toBe(true);
    expect(isVisibleInCurrentEnvironment(undefined, false)).toBe(true);
  });

  it('kutuda varsayılan görünür, yalnız açıkça false olan gizlenir', () => {
    expect(isVisibleInCurrentEnvironment(undefined, true)).toBe(true);
    expect(isVisibleInCurrentEnvironment(true, true)).toBe(true);
    expect(isVisibleInCurrentEnvironment(false, true)).toBe(false);
  });
});

describe('menü kutu kapsamı', () => {
  it.each(CLOUD_ONLY_PATHS)('%s kutuda gizlidir', (path) => {
    const subItem = collectSubItems().find((item) => item.path === path);
    const moduleItem = NAVIGATION_MODULES.find((mod) => mod.path === path);
    const route = ROUTE_REGISTRY[path];

    // Menüde görünen her temsil (modül başlığı ve/veya alt öğe) işaretli olmalı.
    if (subItem) {
      expect(isVisibleInCurrentEnvironment(subItem.availableInBox, true)).toBe(false);
    }
    if (moduleItem) {
      expect(isVisibleInCurrentEnvironment(moduleItem.availableInBox, true)).toBe(false);
    }
    expect(subItem || moduleItem || route).toBeTruthy();
    if (route) {
      expect(isVisibleInCurrentEnvironment(route.availableInBox, true)).toBe(false);
    }
  });

  it.each(BOX_CRITICAL_PATHS)('%s kutuda görünür kalır', (path) => {
    const subItem = collectSubItems().find((item) => item.path === path);
    const moduleItem = NAVIGATION_MODULES.find((mod) => mod.path === path);
    const target = subItem ?? moduleItem;

    expect(target, `${path} navigasyonda bulunamadı`).toBeTruthy();
    expect(isVisibleInCurrentEnvironment(target!.availableInBox, true)).toBe(true);
  });
});
