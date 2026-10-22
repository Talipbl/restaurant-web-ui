import React from "react";
import {
  LayoutDashboard,
  Monitor,
  UtensilsCrossed,
  Package,
  Boxes,
  Truck,
  Lock,
  Settings,
  Grid,
  ChefHat,
  FileText,
  TrendingUp,
  ArrowLeftRight,
  ClipboardCheck,
  Factory,
  Users,
  DollarSign,
  Lightbulb,
  ShoppingBag,
  PackageCheck,
  Undo2,
  AlertTriangle,
  CalendarDays,
  Building2,
  Banknote,
  FileSpreadsheet,
  Percent,
  UserRound,
  RefreshCw,
  HardDrive,
  Layers,
  SlidersHorizontal,
  Printer,
  Home,
  type LucideIcon,
} from "lucide-react";
import { HOST_PERMISSIONS } from "../auth/hostAuthorization";

/**
 * Yönetim çalışma alanı grubu erişim izni.
 * Operasyon personelinin (garson, kasiyer) yönetim ve arka ofis ekranlarına
 * girmesini sınırlandırmak için kullanılır.
 */
export const PERMISSION_WORKSPACE_MANAGEMENT = "Shared.Workspaces.Management";

/**
 * Lojistik ve Depo ekranları erişim izinleri listesi.
 * Bu izinlerden herhangi birine sahip olan depo personeline ana ekranda
 * "Depo & Mal Kabul" fırlatıcı kartı görünür.
 */
export const PERMISSION_LOGISTICS_ANY = [
  "Procurement.GoodsReceipts.View",
  "Procurement.PurchaseOrders.View",
  "Inventory.StockCounts.View",
  "Inventory.StockTransfers.View",
  "Procurement.SupplierReturns.View",
  "Procurement.OrderSuggestions.View",
  "Inventory.ProductionOrders.View",
  "Inventory.Suppliers",
  "Shared.Workspaces.Logistics",
];

/**
 * Bir menü öğesinin / rotanın KİME görünür olduğu.
 *
 * Varsayılan bilinçli olarak "tenant": host, yalnızca AÇIKÇA kendisine işaretlenmiş öğeleri görür
 * (beyaz liste / varsayılan-reddet). Böylece ileride eklenen yeni bir restoran modülü, bayrak
 * koymayı unutan biri yüzünden host menüsüne KAZAYLA sızamaz. Host'un restoran operasyonu yoktur.
 *
 * - "host"   → yalnızca host (kiracı yönetimi, host raporları)
 * - "tenant" → yalnızca kiracı (POS, KDS, stok, satın alma, şubeler...) — VARSAYILAN
 * - "both"   → ikisi de (kullanıcı/rol yönetimi gibi ortak yönetim ekranları)
 */
export type NavAudience = "host" | "tenant" | "both";

/**
 * Çevrimdışı şube kutusu (BranchBox) ortamında rotanın çalışabilme durumu.
 * - "full"     → Çevrimdışı tam çalışır (Yalnızca satış kapsamı: POS, KDS, Masalar, Siparişler, Kasa Oturumu)
 * - "disabled" → Çevrimdışı devre dışıdır; internet bağlantısı gerektirir (Raporlar, Ürün/Stok/Reçete yönetimi vb.)
 */
export type OfflineCapability = "full" | "disabled";

/** Hedef kitle görünürlük kontrolü. */
export function isVisibleToAudience(
  audience: NavAudience | undefined,
  isHost: boolean,
): boolean {
  const effective = audience ?? "tenant";
  if (effective === "both") return true;
  return isHost ? effective === "host" : effective === "tenant";
}

/**
 * Rotanın ŞUBE KUTUSUNDA (BranchBox) yayınlanıp yayınlanmadığı.
 *
 * `offlineCapability` ile KARIŞTIRILMAMALI: o eksen "kutu bulut bağlantısını kaybettiğinde bu
 * ekran çalışır mı" sorusunu yanıtlar. Buradaki soru daha temel — **bu uç noktanın kutuda bir
 * karşılığı var mı?** Kutunun HTTP yüzeyi beyaz listeyle sınırlıdır (bkz. `BranchBoxOptions` →
 * `AllowedApiPrefixes` / `ReadOnlyApiPrefixes`) ve yönetim controller'ları kutunun sürecine hiç
 * girmez. Listede olmayan bir uç, kutu ÇEVRİMİÇİYKEN bile 404 döner.
 *
 * Bayrak konmadığında varsayılan "kutuda görünür": kutunun asıl işi restoran operasyonudur ve
 * menünün büyük çoğunluğu kutuda çalışır. Bulut otoritesinde kalan bir ekran eklerken
 * `availableInBox: false` yazmak gerekir — yazılmazsa şube personeli kutuda menüde gördüğü
 * sayfayı açtığında "Kayıt Bulunamadı / 404" ile karşılaşır.
 */
export function isVisibleInCurrentEnvironment(
  availableInBox: boolean | undefined,
  isBox: boolean,
): boolean {
  if (!isBox) return true;
  return availableInBox ?? true;
}

/**
 * Ekranların kullanım amacına ve donanım tipine göre gruplandırılması (Workspace Context).
 * - "operational" : Dokunmatik ve operasyonel ekranlar (POS, Masa Düzeni, KDS, Siparişler, Kasa Oturumu).
 *                   Full-screen / kiosk modunda, sol sidebar olmadan, operasyonel üst bar ile çalışır.
 * - "logistics"   : Depo, mal kabul ve satın alma ekranları (Mal Kabul, Satın Alma, Sayım, Transfer vb.).
 *                   Barkod okuyucu ve hızlı belge/sayım işlemine odaklı lojistik düzeni ile çalışır.
 * - "management"  : Klasik arka ofis, ERP ve sistem yönetimi (Dashboard, Ürünler, Reçeteler, Raporlar, Admin, Host).
 *                   Sol kenar çubuğu (Sidebar) ve standart masaüstü düzeni ile çalışır.
 * - "common"      : Ortak sayfalar (Profil, 403, Kilit Ekranı vb. her kullanıcı için açık ortak rotalar).
 */
export type WorkspaceGroup = "operational" | "logistics" | "management" | "common";

export interface NavSubItem {
  id: string;
  path: string;
  nameKey: string;
  defaultName: string;
  requiredPermission?: string;
  requiredAnyPermissions?: string[];
  audience?: NavAudience;
  isComingSoon?: boolean;
  offlineCapability?: OfflineCapability;
  offlineDisabledReasonKey?: string;
  /** false → kutuda bu uç yayınlanmıyor; menüde gizlenir (bkz. isVisibleInCurrentEnvironment). */
  availableInBox?: boolean;
  workspaceGroup?: WorkspaceGroup;
}

export interface NavModuleItem {
  id: string;
  nameKey: string;
  defaultName: string;
  icon: LucideIcon;
  path?: string;
  requiredPermission?: string;
  requiredAnyPermissions?: string[];
  audience?: NavAudience;
  isComingSoon?: boolean;
  offlineCapability?: OfflineCapability;
  offlineDisabledReasonKey?: string;
  /** false → kutuda bu uç yayınlanmıyor; menüde gizlenir (bkz. isVisibleInCurrentEnvironment). */
  availableInBox?: boolean;
  workspaceGroup?: WorkspaceGroup;
  subItems?: NavSubItem[];
}

export interface RouteMeta {
  path: string;
  titleKey: string;
  defaultTitle: string;
  parentPath?: string;
  parentTitleKey?: string;
  parentDefaultTitle?: string;
  icon?: LucideIcon;
  requiredPermission?: string;
  audience?: NavAudience;
  isComingSoon?: boolean;
  offlineCapability?: OfflineCapability;
  offlineDisabledReasonKey?: string;
  /** false → kutuda bu uç yayınlanmıyor; menüde gizlenir (bkz. isVisibleInCurrentEnvironment). */
  availableInBox?: boolean;
  workspaceGroup?: WorkspaceGroup;
}

export const NAVIGATION_MODULES: NavModuleItem[] = [
  {
    id: "operational-home",
    nameKey: "OperationalHome",
    defaultName: "Operasyon Ana Ekranı",
    icon: Home,
    path: "/home",
    audience: "tenant",
    offlineCapability: "full",
  },
  {
    id: "dashboard",
    nameKey: "Dashboard",
    defaultName: "Genel Bakış",
    icon: LayoutDashboard,
    path: "/dashboard",
    offlineCapability: "disabled",
    offlineDisabledReasonKey: "OfflineRequiresInternet",
  },
  {
    id: "pos-tables-module",
    nameKey: "PosTerminal",
    defaultName: "Hızlı Satış & Masa Düzeni",
    icon: Monitor,
    path: "/pos",
    subItems: [
      {
        id: "pos",
        path: "/pos",
        nameKey: "PosTerminal",
        defaultName: "POS Sipariş Ekranı",
        offlineCapability: "full",
      },
      {
        id: "tables",
        path: "/tables",
        nameKey: "Tables",
        defaultName: "Masa Düzeni & Salon",
        offlineCapability: "full",
      },
      {
        id: "orders",
        path: "/orders",
        nameKey: "OrdersList",
        defaultName: "Siparişler & Geçmiş",
        offlineCapability: "full",
      },
      {
        id: "cash-sessions",
        path: "/cash-sessions",
        nameKey: "CashSessions",
        defaultName: "Kasa Oturumları",
        requiredPermission: "Shared.CashSessions.View",
        offlineCapability: "full",
      },
      {
        id: "daily-operations-pos",
        path: "/daily-operations",
        nameKey: "DailyOperations",
        defaultName: "Günlük Operasyon & Kapanış",
        requiredPermission: "Shared.BusinessDay.View",
      },
    ],
  },
  {
    id: "kds-module",
    nameKey: "KitchenDisplay",
    defaultName: "Mutfak Ekranı (KDS)",
    icon: UtensilsCrossed,
    path: "/kds",
    offlineCapability: "full",
  },
  {
    id: "product-module",
    nameKey: "Products",
    defaultName: "Ürün - Fiyat Yönetimi",
    icon: Package,
    path: "/products",
    subItems: [
      {
        id: "products",
        path: "/products",
        nameKey: "Products",
        defaultName: "Ürün - Fiyat Kataloğu",
      },
      {
        id: "categories",
        path: "/categories",
        nameKey: "ProductCategories",
        defaultName: "Kategori Yönetimi",
      },
      {
        id: "departments",
        path: "/departments",
        nameKey: "Departments",
        defaultName: "Gelir Merkezi Yönetimi",
        requiredPermission: "Product.Departments",
      },
      {
        id: "modifier-groups",
        path: "/modifier-groups",
        nameKey: "ModifierGroups",
        defaultName: "Modifier Grupları",
      },
      {
        id: "menus",
        path: "/menus",
        nameKey: "Menus",
        defaultName: "Menü Yönetimi",
      },
      {
        id: "campaigns",
        path: "/campaigns",
        nameKey: "Campaigns",
        defaultName: "Kampanyalar & İndirimler",
      },
      {
        id: "recipes",
        path: "/recipes",
        nameKey: "Recipes",
        defaultName: "Reçete Yönetimi",
      },
    ],
  },
  {
    id: "inventory-module",
    nameKey: "Ingredients",
    defaultName: "Stok & Envanter Takibi",
    icon: Boxes,
    path: "/ingredients",
    subItems: [
      {
        id: "ingredients",
        path: "/ingredients",
        nameKey: "Ingredients",
        defaultName: "Stok Takibi",
      },
      {
        id: "low-stock",
        path: "/low-stock",
        nameKey: "LowStock",
        defaultName: "Düşük Stok & Risk Yönetimi",
      },
      {
        id: "expiring-batches",
        path: "/expiring-batches",
        nameKey: "ExpiringBatches",
        defaultName: "SKT & Parti Takibi",
      },
      {
        id: "stock-transactions",
        path: "/stock-transactions",
        nameKey: "StockTransactions",
        defaultName: "Stok Hareketleri & Raporlar",
      },
      {
        id: "stock-transfers",
        path: "/stock-transfers",
        nameKey: "StockTransfers",
        defaultName: "Stok Transferleri",
        requiredPermission: "Inventory.StockTransfers.View",
      },
      {
        id: "stock-counts",
        path: "/stock-counts",
        nameKey: "StockCounts",
        defaultName: "Stok Sayımı",
        requiredPermission: "Inventory.StockCounts.View",
      },
      {
        id: "production-orders",
        path: "/production-orders",
        nameKey: "ProductionOrders",
        defaultName: "Üretim Emirleri",
        requiredPermission: "Inventory.ProductionOrders.View",
      },
    ],
  },
  {
    id: "purchase-module",
    nameKey: "Suppliers",
    defaultName: "Mal Kabul & Satın Alma",
    icon: Truck,
    path: "/suppliers",
    subItems: [
      {
        id: "suppliers",
        path: "/suppliers",
        nameKey: "Suppliers",
        defaultName: "Mal Kabul & Tedarikçiler",
        requiredPermission: "Inventory.Suppliers",
      },
      {
        id: "supplier-pricing",
        path: "/supplier-pricing",
        availableInBox: false,
        nameKey: "SupplierPricing",
        defaultName: "Tedarikçi Fiyat Listesi",
      },
      {
        id: "order-suggestions",
        path: "/order-suggestions",
        availableInBox: false,
        nameKey: "OrderSuggestions",
        defaultName: "Otomatik Sipariş Önerileri",
        requiredPermission: "Procurement.OrderSuggestions.View",
      },
      {
        id: "purchase-orders",
        path: "/purchase-orders",
        nameKey: "PurchaseOrders",
        defaultName: "Satın Alma Siparişleri",
        requiredPermission: "Procurement.PurchaseOrders.View",
      },
      {
        id: "goods-receipts",
        path: "/goods-receipts",
        nameKey: "GoodsReceipts",
        defaultName: "Mal Kabul Belgeleri",
        requiredPermission: "Procurement.GoodsReceipts.View",
      },
      {
        id: "supplier-returns",
        path: "/supplier-returns",
        nameKey: "SupplierReturns",
        defaultName: "Tedarikçiye İadeler",
        requiredPermission: "Procurement.SupplierReturns.View",
      },
    ],
  },
  {
    id: "reports",
    nameKey: "Reports",
    defaultName: "Raporlar & Analizler",
    icon: TrendingUp,
    path: "/reports",
    requiredAnyPermissions: [
      "Order.Orders.ViewDiscountMarginReport",
      "Shared.DayEndReports.View",
      "Shared.SalesReport.View",
      "Order.Orders.ViewTableTurnoverReport",
      "Order.Orders.ViewVoidCompWasteReport",
      "Order.Orders.ViewStaffPerformanceReport",
      "Shared.CashSessions.View",
      "Order.Orders.ViewOrderReport",
      "Shared.SalesReport.ViewDensity",
      "Shared.KitchenPerformance.View",
      "Order.Orders.ViewTipReport",
      "Order.Orders.ViewCampaignUsageReport",
    ],
    subItems: [
      {
        id: "discount-margin",
        path: "/reports",
        nameKey: "DiscountMarginReport",
        defaultName: "İndirim & Kâr Marjı Raporu",
        requiredPermission: "Order.Orders.ViewDiscountMarginReport",
      },
      { id: "day-end-reports", path: "/reports/day-end", availableInBox: false, nameKey: "DayEndReports", defaultName: "Gün Sonu Z Raporu", requiredPermission: "Shared.DayEndReports.View" },
      { id: "sales-report", path: "/reports/sales", availableInBox: false, nameKey: "SalesReport", defaultName: "Satış Raporu", requiredPermission: "Shared.SalesReport.View" },
      { id: "table-efficiency", path: "/reports/table-efficiency", nameKey: "TableEfficiency", defaultName: "Masa Verimliliği", requiredPermission: "Order.Orders.ViewTableTurnoverReport" },
      { id: "void-comp-waste", path: "/reports/void-comp-waste", nameKey: "VoidCompWaste", defaultName: "İptal, İkram ve Zayi Denetimi", requiredPermission: "Order.Orders.ViewVoidCompWasteReport" },
      { id: "staff-performance", path: "/reports/staff-performance", nameKey: "StaffPerformance", defaultName: "Personel Performansı", requiredPermission: "Order.Orders.ViewStaffPerformanceReport" },
      { id: "kitchen-performance", path: "/reports/kitchen-performance", availableInBox: false, nameKey: "KitchenPerformance", defaultName: "Mutfak Performansı", requiredPermission: "Shared.KitchenPerformance.View" },
      { id: "tip-report", path: "/reports/tips", nameKey: "TipReport", defaultName: "Bahşiş Raporu", requiredPermission: "Order.Orders.ViewTipReport" },
      { id: "campaign-usage", path: "/reports/campaign-usage", nameKey: "CampaignUsage", defaultName: "Kampanya ve İndirim Kullanımı", requiredPermission: "Order.Orders.ViewCampaignUsageReport" },
      {
        id: "cash-session-reports",
        path: "/reports/cash-sessions",
        availableInBox: false,
        nameKey: "CashSessionReports",
        defaultName: "Kasa Mutabakat Raporu",
        requiredPermission: "Shared.CashSessions.View",
      },
      {
        id: "order-reports",
        path: "/reports/orders",
        nameKey: "OrderReports",
        defaultName: "Adisyon Denetim Raporu",
        requiredPermission: "Order.Orders.ViewOrderReport",
      },
      {
        id: "daily-operations",
        path: "/daily-operations",
        nameKey: "DailyOperations",
        defaultName: "Günlük Operasyon",
        requiredPermission: "Shared.BusinessDay.View",
      },
      {
        id: "hourly-sales-density",
        path: "/reports/hourly-sales-density",
        availableInBox: false,
        nameKey: "HourlySalesDensity",
        defaultName: "Saatlik Satış Yoğunluğu",
        requiredPermission: "Shared.SalesReport.ViewDensity",
      },
    ],
  },
  {
    id: "settings-module",
    nameKey: "Settings",
    defaultName: "Ayarlar",
    icon: Settings,
    path: "/settings",
    availableInBox: false,
    requiredAnyPermissions: [
      "Product.Settings.Manage",
      "Inventory.Settings.Manage",
      "Shared.TenantProfiles",
    ],
    subItems: [
      {
        id: "business-profile",
        path: "/settings/business-profile",
        availableInBox: false,
        nameKey: "BusinessProfile",
        defaultName: "İşletme Profili",
        requiredPermission: "Shared.TenantProfiles",
      },
      {
        id: "settings",
        path: "/settings",
        availableInBox: false,
        nameKey: "SystemSettings",
        defaultName: "Sistem Ayarları",
        requiredAnyPermissions: [
          "Product.Settings.Manage",
          "Inventory.Settings.Manage",
        ],
      },
    ],
  },
  // ── HOST ALANI ────────────────────────────────────────────────────────────
  // Host'un açılış sayfası. Kiracının /dashboard'unun karşılığıdır - restoran
  // operasyonu yerine kiracı/kota/modül özeti gösterir.
  {
    id: "host-dashboard",
    nameKey: "HostDashboard",
    defaultName: "Host Paneli",
    icon: LayoutDashboard,
    path: "/host",
    audience: "host",
  },
  {
    id: "host-management",
    nameKey: "HostManagement",
    defaultName: "Kiracı Yönetimi",
    icon: Building2,
    path: "/admin/tenants",
    requiredPermission: HOST_PERMISSIONS.tenants.default,
    audience: "host",
    subItems: [
      {
        id: "host-tenants",
        path: "/admin/tenants",
        nameKey: "TenantManagement",
        defaultName: "Tenantlar",
        requiredPermission: HOST_PERMISSIONS.tenants.default,
        audience: "host",
      },
    ],
  },
  {
    id: "host-reports",
    nameKey: "HostReports",
    defaultName: "Host Raporları",
    icon: TrendingUp,
    path: "/host/reports/quota-usage",
    requiredPermission: HOST_PERMISSIONS.tenantQuotas.default,
    audience: "host",
    subItems: [
      {
        id: "host-quota-usage",
        path: "/host/reports/quota-usage",
        nameKey: "QuotaUsageReport",
        defaultName: "Kota Kullanımı",
        requiredPermission: HOST_PERMISSIONS.tenantQuotas.default,
        audience: "host",
      },
      {
        id: "host-module-adoption",
        path: "/host/reports/module-adoption",
        nameKey: "ModuleAdoptionReport",
        defaultName: "Modül Kullanımı",
        requiredPermission: HOST_PERMISSIONS.tenantQuotas.default,
        audience: "host",
      },
    ],
  },
  {
    id: "host-branch-boxes",
    nameKey: "HostBranchBoxesTitle",
    defaultName: "Şube Kutuları (BranchBox)",
    icon: HardDrive,
    path: "/host/branch-boxes",
    requiredPermission: HOST_PERMISSIONS.branchBoxes.default,
    audience: "host",
  },
  {
    id: "host-branch-box-rollouts",
    nameKey: "HostBranchBoxRolloutsTitle",
    defaultName: "Filo Yazılım Dağıtımı",
    icon: Layers,
    path: "/host/branch-box-rollouts",
    requiredPermission: HOST_PERMISSIONS.branchBoxRollouts.default,
    audience: "host",
  },
  {
    id: "host-features",
    nameKey: "HostFeatures",
    defaultName: "Host Özellikleri",
    icon: Settings,
    path: "/host/features",
    requiredPermission: HOST_PERMISSIONS.features.manageHostFeatures,
    audience: "host",
  },
  {
    id: "host-settings",
    nameKey: "HostSettings",
    defaultName: "Host Ayarları",
    icon: SlidersHorizontal,
    path: "/host/settings",
    audience: "host",
  },
  // ── ORTAK YÖNETİM ─────────────────────────────────────────────────────────
  // Kullanıcı ve rol yönetimi HEM host hem kiracı için anlamlıdır (host kendi
  // yönetici hesaplarını buradan yönetir). Organizasyon Birimleri ise bir
  // restoran/şube kavramı olduğundan yalnızca kiracıya bırakılır.
  {
    id: "admin",
    nameKey: "AdminManagement",
    defaultName: "Yönetim & Yetkiler",
    icon: Users,
    // Yönetim modülü hem host hem kiracı için geçerlidir.
    audience: "both",
    subItems: [
      {
        id: "admin-overview",
        path: "/admin",
        availableInBox: false,
        nameKey: "AdminOverview",
        defaultName: "Yönetim Paneli",
        audience: "both",
      },
      {
        id: "admin-users",
        path: "/admin/users",
        availableInBox: false,
        nameKey: "Users",
        defaultName: "Kullanıcı Yönetimi",
        requiredPermission: "AbpIdentity.Users",
        audience: "both",
      },
      {
        id: "admin-roles",
        path: "/admin/roles",
        availableInBox: false,
        nameKey: "Roles",
        defaultName: "Rol ve İzin Yönetimi",
        requiredPermission: "AbpIdentity.Roles",
        audience: "both",
      },
      {
        id: "admin-organization-units",
        path: "/admin/organization-units",
        availableInBox: false,
        nameKey: "OrganizationUnits",
        defaultName: "Organizasyon Birimleri",
        requiredPermission: "Shared.OrganizationUnits.View",
      },
      {
        id: "admin-sync-exceptions",
        path: "/admin/sync-exceptions",
        availableInBox: false,
        nameKey: "SyncExceptions",
        defaultName: "Senkron İstisnaları",
        requiredPermission: "Sync.Exceptions.Manage",
        offlineCapability: "disabled",
        offlineDisabledReasonKey: "OfflineRequiresInternet",
      },
      {
        id: "admin-branch-boxes",
        path: "/admin/branch-boxes",
        availableInBox: false,
        nameKey: "BranchBoxesPortal",
        defaultName: "Şube Kutuları & Geçiş",
        requiredPermission: "Devices.BranchBoxes",
        audience: "tenant",
        offlineCapability: "disabled",
        offlineDisabledReasonKey: "OfflineRequiresInternet",
      },
      {
        id: "admin-devices",
        path: "/admin/devices",
        availableInBox: true,
        nameKey: "DevicesTitle",
        defaultName: "Cihazlar & Terminaller",
        requiredPermission: "Devices.BranchBoxes",
        audience: "tenant",
        offlineCapability: "full",
      },
    ],
  },
];

export const ROUTE_REGISTRY: Record<string, RouteMeta> = {
  "/home": {
    path: "/home",
    titleKey: "OperationalHome",
    defaultTitle: "Operasyon Ana Ekranı",
    icon: LayoutDashboard,
    workspaceGroup: "operational",
    offlineCapability: "full",
  },
  "/dashboard": {
    path: "/dashboard",
    titleKey: "Dashboard",
    defaultTitle: "Genel Bakış",
    icon: LayoutDashboard,
  },
  "/pos": {
    path: "/pos",
    titleKey: "PosTerminal",
    defaultTitle: "POS Sipariş Ekranı",
    parentPath: "/home",
    parentTitleKey: "OperationalHome",
    parentDefaultTitle: "Operasyon Ana Ekranı",
    icon: Monitor,
  },
  "/tables": {
    path: "/tables",
    titleKey: "Tables",
    defaultTitle: "Masa Düzeni & Salon",
    parentPath: "/pos",
    parentTitleKey: "PosTerminal",
    parentDefaultTitle: "Hızlı Satış & Masa Düzeni",
    icon: Grid,
  },
  "/orders": {
    path: "/orders",
    titleKey: "OrdersList",
    defaultTitle: "Siparişler & Geçmiş",
    parentPath: "/pos",
    parentTitleKey: "PosTerminal",
    parentDefaultTitle: "Hızlı Satış & Masa Düzeni",
    icon: UtensilsCrossed,
  },
  "/orders/$id": {
    path: "/orders/$id",
    titleKey: "OrderDetail",
    defaultTitle: "Sipariş Detayı",
    parentPath: "/orders",
    parentTitleKey: "OrdersList",
    parentDefaultTitle: "Siparişler & Geçmiş",
    icon: UtensilsCrossed,
  },
  "/kds": {
    path: "/kds",
    titleKey: "KitchenDisplay",
    defaultTitle: "Mutfak Ekranı (KDS)",
    icon: UtensilsCrossed,
  },
  "/daily-operations": {
    path: "/daily-operations",
    titleKey: "DailyOperations",
    defaultTitle: "Günlük Operasyon",
    parentPath: "/reports",
    parentTitleKey: "Reports",
    parentDefaultTitle: "Raporlar & Analizler",
    icon: CalendarDays,
    requiredPermission: "Shared.BusinessDay.View",
    workspaceGroup: "management",
  },
  "/cash-sessions": {
    path: "/cash-sessions",
    titleKey: "CashSessions",
    defaultTitle: "Kasa Oturumları",
    parentPath: "/pos",
    parentTitleKey: "PosTerminal",
    parentDefaultTitle: "Hızlı Satış & Masa Düzeni",
    icon: Banknote,
    requiredPermission: "Shared.CashSessions.View",
  },
  "/reports/cash-sessions": {
    path: "/reports/cash-sessions",
    availableInBox: false,
    titleKey: "CashSessionReports",
    defaultTitle: "Kasa Mutabakat Raporu",
    parentPath: "/reports",
    parentTitleKey: "Reports",
    parentDefaultTitle: "Raporlar & Analizler",
    icon: FileSpreadsheet,
    requiredPermission: "Shared.CashSessions.View",
  },
  "/reports/day-end": {
    path: "/reports/day-end",
    availableInBox: false,
    titleKey: "DayEndReports",
    defaultTitle: "Gün Sonu Z Raporu",
    parentPath: "/reports",
    parentTitleKey: "Reports",
    parentDefaultTitle: "Raporlar & Analizler",
    icon: FileSpreadsheet,
    requiredPermission: "Shared.DayEndReports.View",
  },
  "/reports/sales": { path: "/reports/sales", availableInBox: false, titleKey: "SalesReport", defaultTitle: "Satış Raporu", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Shared.SalesReport.View" },
  "/reports/table-efficiency": { path: "/reports/table-efficiency", titleKey: "TableEfficiency", defaultTitle: "Masa Verimliliği", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Order.Orders.ViewTableTurnoverReport" },
  "/reports/void-comp-waste": { path: "/reports/void-comp-waste", titleKey: "VoidCompWaste", defaultTitle: "İptal, İkram ve Zayi Denetimi", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Order.Orders.ViewVoidCompWasteReport" },
  "/reports/staff-performance": { path: "/reports/staff-performance", titleKey: "StaffPerformance", defaultTitle: "Personel Performansı", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Order.Orders.ViewStaffPerformanceReport" },
  "/reports/kitchen-performance": { path: "/reports/kitchen-performance", availableInBox: false, titleKey: "KitchenPerformance", defaultTitle: "Mutfak Performansı", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Shared.KitchenPerformance.View" },
  "/reports/tips": { path: "/reports/tips", titleKey: "TipReport", defaultTitle: "Bahşiş Raporu", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Order.Orders.ViewTipReport" },
  "/reports/campaign-usage": { path: "/reports/campaign-usage", titleKey: "CampaignUsage", defaultTitle: "Kampanya ve İndirim Kullanımı", parentPath: "/reports", parentTitleKey: "Reports", parentDefaultTitle: "Raporlar & Analizler", icon: FileSpreadsheet, requiredPermission: "Order.Orders.ViewCampaignUsageReport" },
  "/reports/orders": {
    path: "/reports/orders",
    titleKey: "OrderReports",
    defaultTitle: "Adisyon Denetim Raporu",
    parentPath: "/reports",
    parentTitleKey: "Reports",
    parentDefaultTitle: "Raporlar & Analizler",
    icon: FileText,
    requiredPermission: "Order.Orders.ViewOrderReport",
  },
  "/reports/hourly-sales-density": {
    path: "/reports/hourly-sales-density",
    availableInBox: false,
    titleKey: "HourlySalesDensity",
    defaultTitle: "Saatlik Satış Yoğunluğu",
    parentPath: "/reports",
    parentTitleKey: "Reports",
    parentDefaultTitle: "Raporlar & Analizler",
    icon: FileText,
    requiredPermission: "Shared.SalesReport.ViewDensity",
  },
  "/products": {
    path: "/products",
    titleKey: "Products",
    defaultTitle: "Ürün - Fiyat Kataloğu",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: Package,
  },
  "/categories": {
    path: "/categories",
    titleKey: "ProductCategories",
    defaultTitle: "Kategori Yönetimi",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: FileText,
  },
  "/departments": {
    path: "/departments",
    titleKey: "Departments",
    defaultTitle: "Gelir Merkezi Yönetimi",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: Building2,
    requiredPermission: "Product.Departments",
  },
  "/modifier-groups": {
    path: "/modifier-groups",
    titleKey: "ModifierGroups",
    defaultTitle: "Modifier Grupları",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: Grid,
  },
  "/menus": {
    path: "/menus",
    titleKey: "Menus",
    defaultTitle: "Menü Yönetimi",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: Grid,
  },
  "/campaigns": {
    path: "/campaigns",
    titleKey: "Campaigns",
    defaultTitle: "Kampanyalar & İndirimler",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: Percent,
  },
  "/recipes": {
    path: "/recipes",
    titleKey: "Recipes",
    defaultTitle: "Reçete Yönetimi",
    parentPath: "/products",
    parentTitleKey: "Products",
    parentDefaultTitle: "Ürün - Fiyat Yönetimi",
    icon: ChefHat,
  },
  "/recipes/new": {
    path: "/recipes/new",
    titleKey: "CreateRecipe",
    defaultTitle: "Yeni Reçete Oluştur",
    parentPath: "/recipes",
    parentTitleKey: "Recipes",
    parentDefaultTitle: "Reçete Yönetimi",
    icon: ChefHat,
  },
  "/recipes/$recipeId/edit": {
    path: "/recipes/$recipeId/edit",
    titleKey: "EditRecipe",
    defaultTitle: "Reçete Düzenle",
    parentPath: "/recipes",
    parentTitleKey: "Recipes",
    parentDefaultTitle: "Reçete Yönetimi",
    icon: ChefHat,
  },
  "/ingredients": {
    path: "/ingredients",
    titleKey: "Ingredients",
    defaultTitle: "Stok Takibi",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: Boxes,
  },
  "/low-stock": {
    path: "/low-stock",
    titleKey: "LowStock",
    defaultTitle: "Düşük Stok & Risk Yönetimi",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: AlertTriangle,
  },
  "/expiring-batches": {
    path: "/expiring-batches",
    titleKey: "ExpiringBatches",
    defaultTitle: "SKT & Parti Takibi",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: CalendarDays,
  },
  "/stock-transactions": {
    path: "/stock-transactions",
    titleKey: "StockTransactions",
    defaultTitle: "Stok Hareketleri & Raporlar",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: TrendingUp,
  },
  "/stock-transfers": {
    path: "/stock-transfers",
    titleKey: "StockTransfers",
    defaultTitle: "Stok Transferleri",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: ArrowLeftRight,
  },
  "/stock-counts": {
    path: "/stock-counts",
    titleKey: "StockCounts",
    defaultTitle: "Stok Sayımı",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: ClipboardCheck,
  },
  "/production-orders": {
    path: "/production-orders",
    titleKey: "ProductionOrders",
    defaultTitle: "Üretim Emirleri",
    parentPath: "/ingredients",
    parentTitleKey: "Ingredients",
    parentDefaultTitle: "Stok & Envanter Takibi",
    icon: Factory,
  },
  "/suppliers": {
    path: "/suppliers",
    titleKey: "Suppliers",
    defaultTitle: "Mal Kabul & Tedarikçiler",
    parentPath: "/suppliers",
    parentTitleKey: "Suppliers",
    parentDefaultTitle: "Mal Kabul & Satın Alma",
    icon: Truck,
  },
  "/supplier-pricing": {
    path: "/supplier-pricing",
    availableInBox: false,
    titleKey: "SupplierPricing",
    defaultTitle: "Tedarikçi Fiyat Listesi",
    parentPath: "/suppliers",
    parentTitleKey: "Suppliers",
    parentDefaultTitle: "Mal Kabul & Satın Alma",
    icon: DollarSign,
  },
  "/order-suggestions": {
    path: "/order-suggestions",
    availableInBox: false,
    titleKey: "OrderSuggestions",
    defaultTitle: "Otomatik Sipariş Önerileri",
    parentPath: "/suppliers",
    parentTitleKey: "Suppliers",
    parentDefaultTitle: "Mal Kabul & Satın Alma",
    icon: Lightbulb,
  },
  "/purchase-orders": {
    path: "/purchase-orders",
    titleKey: "PurchaseOrders",
    defaultTitle: "Satın Alma Siparişleri",
    parentPath: "/suppliers",
    parentTitleKey: "Suppliers",
    parentDefaultTitle: "Mal Kabul & Satın Alma",
    icon: ShoppingBag,
  },
  "/goods-receipts": {
    path: "/goods-receipts",
    titleKey: "GoodsReceipts",
    defaultTitle: "Mal Kabul Belgeleri",
    parentPath: "/suppliers",
    parentTitleKey: "Suppliers",
    parentDefaultTitle: "Mal Kabul & Satın Alma",
    icon: PackageCheck,
  },
  "/goods-receipts/new": {
    path: "/goods-receipts/new",
    titleKey: "NewGoodsReceipt",
    defaultTitle: "Yeni Mal Kabul",
    parentPath: "/goods-receipts",
    parentTitleKey: "GoodsReceipts",
    parentDefaultTitle: "Mal Kabul Belgeleri",
    icon: PackageCheck,
  },
  "/supplier-returns": {
    path: "/supplier-returns",
    titleKey: "SupplierReturns",
    defaultTitle: "Tedarikçiye İadeler",
    parentPath: "/suppliers",
    parentTitleKey: "Suppliers",
    parentDefaultTitle: "Mal Kabul & Satın Alma",
    icon: Undo2,
    requiredPermission: "Procurement.SupplierReturns.View",
  },
  "/reports": {
    path: "/reports",
    titleKey: "Reports",
    defaultTitle: "Raporlar & Analizler",
    icon: TrendingUp,
    requiredPermission: "Order.Orders.ViewDiscountMarginReport",
  },
  "/admin": {
    path: "/admin",
    availableInBox: false,
    titleKey: "AdminManagement",
    defaultTitle: "Yönetim & Yetkiler",
    icon: Users,
    audience: "both",
  },
  // Kullanıcı yönetimi
  "/admin/users": {
    path: "/admin/users",
    availableInBox: false,
    titleKey: "Users",
    defaultTitle: "Kullanıcı Yönetimi",
    parentPath: "/admin",
    parentTitleKey: "AdminManagement",
    parentDefaultTitle: "Yönetim & Yetkiler",
    icon: Users,
    requiredPermission: "AbpIdentity.Users",
    audience: "both",
  },
  "/admin/roles": {
    path: "/admin/roles",
    availableInBox: false,
    titleKey: "Roles",
    defaultTitle: "Rol ve İzin Yönetimi",
    parentPath: "/admin",
    parentTitleKey: "AdminManagement",
    parentDefaultTitle: "Yönetim & Yetkiler",
    icon: Lock,
    requiredPermission: "AbpIdentity.Roles",
    audience: "both",
  },
  "/admin/organization-units": {
    path: "/admin/organization-units",
    availableInBox: false,
    titleKey: "OrganizationUnits",
    defaultTitle: "Organizasyon Birimleri",
    parentPath: "/admin",
    parentTitleKey: "AdminManagement",
    parentDefaultTitle: "Yönetim & Yetkiler",
    icon: Users,
    requiredPermission: "Shared.OrganizationUnits.View",
  },
  "/admin/sync-exceptions": {
    path: "/admin/sync-exceptions",
    availableInBox: false,
    titleKey: "SyncExceptions",
    defaultTitle: "Senkron İstisnaları",
    parentPath: "/admin",
    parentTitleKey: "AdminManagement",
    parentDefaultTitle: "Yönetim & Yetkiler",
    icon: RefreshCw,
    requiredPermission: "Sync.Exceptions.Manage",
    offlineCapability: "disabled",
    offlineDisabledReasonKey: "OfflineRequiresInternet",
  },
  "/admin/branch-boxes": {
    path: "/admin/branch-boxes",
    availableInBox: false,
    titleKey: "BranchBoxesPortal",
    defaultTitle: "Şube Kutuları & Geçiş",
    parentPath: "/admin",
    parentTitleKey: "AdminManagement",
    parentDefaultTitle: "Yönetim & Yetkiler",
    icon: HardDrive,
    requiredPermission: "Devices.BranchBoxes",
    audience: "tenant",
    offlineCapability: "disabled",
    offlineDisabledReasonKey: "OfflineRequiresInternet",
  },
  "/admin/devices": {
    path: "/admin/devices",
    availableInBox: true,
    titleKey: "DevicesTitle",
    defaultTitle: "Cihazlar & Terminaller",
    parentPath: "/admin",
    parentTitleKey: "AdminManagement",
    parentDefaultTitle: "Yönetim & Yetkiler",
    icon: Printer,
    requiredPermission: "Devices.BranchBoxes",
    audience: "tenant",
    offlineCapability: "full",
  },
  "/host/branch-boxes": {
    path: "/host/branch-boxes",
    titleKey: "HostBranchBoxesTitle",
    defaultTitle: "Şube Kutuları & Geçiş",
    parentPath: "/host",
    parentTitleKey: "HostDashboard",
    parentDefaultTitle: "Host Paneli",
    icon: HardDrive,
    requiredPermission: HOST_PERMISSIONS.branchBoxes.default,
    audience: "host",
    offlineCapability: "disabled",
    offlineDisabledReasonKey: "OfflineRequiresInternet",
  },
  "/host/branch-box-rollouts": {
    path: "/host/branch-box-rollouts",
    titleKey: "HostBranchBoxRolloutsTitle",
    defaultTitle: "Filo Yazılım Dağıtımı",
    parentPath: "/host",
    parentTitleKey: "HostDashboard",
    parentDefaultTitle: "Host Paneli",
    icon: Layers,
    requiredPermission: HOST_PERMISSIONS.branchBoxRollouts.default,
    audience: "host",
    offlineCapability: "disabled",
    offlineDisabledReasonKey: "OfflineRequiresInternet",
  },
  "/admin/tenants": {
    path: "/admin/tenants",
    titleKey: "TenantManagement",
    defaultTitle: "Tenantlar",
    icon: Building2,
    requiredPermission: HOST_PERMISSIONS.tenants.default,
    audience: "host",
  },
  "/admin/tenants/$tenantId": {
    path: "/admin/tenants/$tenantId",
    titleKey: "TenantDetails",
    defaultTitle: "Tenant Detayı",
    parentPath: "/admin/tenants",
    parentTitleKey: "TenantManagement",
    parentDefaultTitle: "Tenantlar",
    icon: Building2,
    requiredPermission: HOST_PERMISSIONS.tenants.default,
    audience: "host",
  },
  "/host": {
    path: "/host",
    titleKey: "HostDashboard",
    defaultTitle: "Yönetici Paneli",
    icon: LayoutDashboard,
    audience: "host",
  },
  "/host/reports/quota-usage": {
    path: "/host/reports/quota-usage",
    titleKey: "QuotaUsageReport",
    defaultTitle: "Kota Kullanımı",
    parentPath: "/host",
    parentTitleKey: "HostDashboard",
    parentDefaultTitle: "Host Paneli",
    icon: FileSpreadsheet,
    requiredPermission: HOST_PERMISSIONS.tenantQuotas.default,
    audience: "host",
  },
  "/host/reports/module-adoption": {
    path: "/host/reports/module-adoption",
    titleKey: "ModuleAdoptionReport",
    defaultTitle: "Modül Kullanımı",
    parentPath: "/host",
    parentTitleKey: "HostDashboard",
    parentDefaultTitle: "Host Paneli",
    icon: FileSpreadsheet,
    requiredPermission: HOST_PERMISSIONS.tenantQuotas.default,
    audience: "host",
  },
  "/host/features": {
    path: "/host/features",
    titleKey: "HostFeatures",
    defaultTitle: "Host Özellikleri",
    parentPath: "/host",
    parentTitleKey: "HostDashboard",
    parentDefaultTitle: "Host Paneli",
    icon: Settings,
    requiredPermission: HOST_PERMISSIONS.features.manageHostFeatures,
    audience: "host",
  },
  "/host/settings": {
    path: "/host/settings",
    titleKey: "HostSettings",
    defaultTitle: "Host Ayarları",
    parentPath: "/host",
    parentTitleKey: "HostDashboard",
    parentDefaultTitle: "Host Paneli",
    icon: SlidersHorizontal,
    audience: "host",
    offlineCapability: "disabled",
    offlineDisabledReasonKey: "OfflineRequiresInternet",
  },
  "/403": {
    path: "/403",
    titleKey: "Forbidden",
    defaultTitle: "Yetkisiz Erişim",
    audience: "both",
    workspaceGroup: "common",
  },
  "/lock": {
    path: "/lock",
    titleKey: "LockScreen",
    defaultTitle: "Kilit Ekranı",
    icon: Lock,
    workspaceGroup: "common",
  },
  // Kullanıcı profil ve hesap ayarları
  "/profile": {
    path: "/profile",
    availableInBox: false,
    titleKey: "MyProfile",
    defaultTitle: "Profilim",
    icon: UserRound,
    audience: "both",
    workspaceGroup: "common",
  },
  "/settings": {
    path: "/settings",
    availableInBox: false,
    titleKey: "SystemSettings",
    defaultTitle: "Sistem Ayarları",
    parentPath: "/settings",
    parentTitleKey: "Settings",
    parentDefaultTitle: "Ayarlar",
    icon: Settings,
  },
  "/settings/business-profile": {
    path: "/settings/business-profile",
    availableInBox: false,
    titleKey: "BusinessProfile",
    defaultTitle: "İşletme Profili",
    parentPath: "/settings",
    parentTitleKey: "Settings",
    parentDefaultTitle: "Ayarlar",
    icon: Building2,
  },
};

export interface BreadcrumbSegment {
  label: string;
  path?: string;
}

function matchesRoutePattern(pattern: string, pathname: string): boolean {
  const patternSegments = pattern.split("/").filter(Boolean);
  const pathSegments = pathname.split("/").filter(Boolean);

  return (
    patternSegments.length === pathSegments.length &&
    patternSegments.every(
      (segment, index) => segment.startsWith("$") || segment === pathSegments[index],
    )
  );
}

export function getRouteMeta(pathname: string): RouteMeta | undefined {
  return (
    ROUTE_REGISTRY[pathname] ||
    Object.entries(ROUTE_REGISTRY).find(([pattern]) =>
      matchesRoutePattern(pattern, pathname),
    )?.[1]
  );
}

export function getBreadcrumbItems(
  pathname: string,
  localize?: (key: string, defaultValue?: string) => string,
): BreadcrumbSegment[] {
  const l = localize || ((_key: string, def?: string) => def || _key);
  const meta = getRouteMeta(pathname);

  const rootSegment: BreadcrumbSegment = {
    label: l("Home", "Ana Sayfa"),
    path: "/dashboard",
  };

  if (!meta) {
    return [rootSegment, { label: l("Page", "Sayfa"), path: pathname }];
  }

  const items: BreadcrumbSegment[] = [rootSegment];
  const currentLabel = l(meta.titleKey, meta.defaultTitle);
  const parentLabel =
    meta.parentTitleKey || meta.parentDefaultTitle
      ? l(meta.parentTitleKey || "", meta.parentDefaultTitle)
      : undefined;

  // Only include parent breadcrumb if it exists and is distinct from the current page
  if (
    meta.parentPath &&
    meta.parentDefaultTitle &&
    meta.parentPath !== meta.path &&
    parentLabel !== currentLabel
  ) {
    items.push({
      label: parentLabel || meta.parentDefaultTitle,
      path: meta.parentPath,
    });
  }

  items.push({
    label: currentLabel,
    path: meta.path,
  });

  return items;
}

/**
 * Çevrimdışı tam çalışabilen rotaların listesi.
 */
export const OFFLINE_FULL_CAPABILITY_ROUTES: ReadonlySet<string> = new Set([
  "/pos",
  "/tables",
  "/orders",
  "/orders/$id",
  "/kds",
  "/cash-sessions",
]);

/**
 * Verilen rota yolunun çevrimdışı desteklenip desteklenmediğini döner.
 */
export function isRouteSupportedOffline(pathname: string): boolean {
  const meta = getRouteMeta(pathname);
  if (meta?.offlineCapability) {
    return meta.offlineCapability === "full";
  }
  return OFFLINE_FULL_CAPABILITY_ROUTES.has(pathname);
}

// ── MERKEZÎ ÇEVRİMDİŞI YETENEK MATRİSİ ATAMASI ───────────────
// Her rotanın ve menü öğesinin çevrimdışı durumunu garanti eder; dağınık kontrolleri engeller.
for (const [path, meta] of Object.entries(ROUTE_REGISTRY)) {
  if (!meta.offlineCapability) {
    if (OFFLINE_FULL_CAPABILITY_ROUTES.has(path)) {
      meta.offlineCapability = "full";
    } else {
      meta.offlineCapability = "disabled";
      meta.offlineDisabledReasonKey = "OfflineRequiresInternet";
    }
  }
}

for (const mod of NAVIGATION_MODULES) {
  if (mod.subItems) {
    for (const sub of mod.subItems) {
      if (!sub.offlineCapability) {
        if (OFFLINE_FULL_CAPABILITY_ROUTES.has(sub.path)) {
          sub.offlineCapability = "full";
        } else {
          sub.offlineCapability = "disabled";
          sub.offlineDisabledReasonKey = "OfflineRequiresInternet";
        }
      }
    }
  } else if (!mod.offlineCapability && mod.path) {
    if (OFFLINE_FULL_CAPABILITY_ROUTES.has(mod.path)) {
      mod.offlineCapability = "full";
    } else {
      mod.offlineCapability = "disabled";
      mod.offlineDisabledReasonKey = "OfflineRequiresInternet";
    }
  }
}

// ── MERKEZÎ WORKSPACE / EKRAN GRUBU TANIMLARI ───────────────────
export const COMMON_ROUTES: ReadonlySet<string> = new Set([
  "/profile",
  "/403",
  "/lock",
]);

export const OPERATIONAL_ROUTES: ReadonlySet<string> = new Set([
  "/home",
  "/pos",
  "/tables",
  "/orders",
  "/orders/$id",
  "/kds",
  "/cash-sessions",
]);

export const LOGISTICS_ROUTES: ReadonlySet<string> = new Set([
  "/suppliers",
  "/supplier-pricing",
  "/order-suggestions",
  "/purchase-orders",
  "/goods-receipts",
  "/supplier-returns",
  "/stock-counts",
  "/stock-transfers",
  "/production-orders",
]);

/**
 * Operasyon Ana Ekranı (/home) Fırlatıcı Kartları (FED-192).
 * Hub-and-spoke modelinde modüllere geçiş sağlayan dokunmatik kartlar.
 */
export interface OperationalLauncherTile {
  id: string;
  path: string;
  titleKey: string;
  defaultTitle: string;
  subtitleKey: string;
  defaultSubtitle: string;
  icon: LucideIcon;
  variant: "primary" | "success" | "warning" | "danger" | "purple" | "neutral";
  requiredPermission?: string;
  requiredAnyPermissions?: string[];
  audience?: NavAudience;
  availableInBox?: boolean;
  offlineCapability?: OfflineCapability;
  offlineDisabledReasonKey?: string;
}

export const OPERATIONAL_LAUNCHER_TILES: OperationalLauncherTile[] = [
  {
    id: "tables",
    path: "/tables",
    titleKey: "TablesTileTitle",
    defaultTitle: "Masalar",
    subtitleKey: "TablesTileSubtitle",
    defaultSubtitle: "Dolu / toplam masa",
    icon: Grid,
    variant: "primary",
    requiredPermission: "Order.Tables.View",
    offlineCapability: "full",
  },
  {
    id: "pos-takeaway",
    path: "/pos?serviceType=TakeAway",
    titleKey: "QuickSaleTileTitle",
    defaultTitle: "Hızlı Satış",
    subtitleKey: "QuickSaleTileSubtitle",
    defaultSubtitle: "Gel-al ve tezgâh",
    icon: Monitor,
    variant: "primary",
    requiredPermission: "Order.Orders.Create",
    offlineCapability: "full",
  },
  {
    id: "pos-delivery",
    path: "/pos?serviceType=Delivery",
    titleKey: "DeliveryTileTitle",
    defaultTitle: "Paket Sipariş",
    subtitleKey: "DeliveryTileSubtitle",
    defaultSubtitle: "Bekleyen paket siparişler",
    icon: ShoppingBag,
    variant: "primary",
    requiredPermission: "Order.Orders.Create",
    offlineCapability: "full",
  },
  {
    id: "kds",
    path: "/kds",
    titleKey: "KdsTileTitle",
    defaultTitle: "Mutfak",
    subtitleKey: "KdsTileSubtitle",
    defaultSubtitle: "Hazırlanan ürün sayısı",
    icon: UtensilsCrossed,
    variant: "primary",
    offlineCapability: "full",
  },
  {
    id: "orders",
    path: "/orders",
    titleKey: "OrdersTileTitle",
    defaultTitle: "Siparişler",
    subtitleKey: "OrdersTileSubtitle",
    defaultSubtitle: "Açık adisyon sayısı",
    icon: FileText,
    variant: "primary",
    requiredPermission: "Order.Orders.View",
    offlineCapability: "full",
  },
  {
    id: "cash-sessions",
    path: "/cash-sessions",
    titleKey: "CashSessionsTileTitle",
    defaultTitle: "Kasa",
    subtitleKey: "CashSessionsTileSubtitle",
    defaultSubtitle: "Aktif kasa ve durumu",
    icon: Banknote,
    variant: "primary",
    requiredPermission: "Shared.CashSessions.View",
    offlineCapability: "full",
  },
  {
    id: "logistics",
    path: "/goods-receipts",
    titleKey: "LogisticsTileTitle",
    defaultTitle: "Depo & Mal Kabul",
    subtitleKey: "LogisticsTileSubtitle",
    defaultSubtitle: "Mal kabul ve stok hareketleri",
    icon: PackageCheck,
    variant: "primary",
    requiredAnyPermissions: PERMISSION_LOGISTICS_ANY,
    availableInBox: true,
    offlineCapability: "full",
  },
];

/**
 * Verilen rota yolunun hangi Workspace grubuna (operational, logistics, management, common) ait olduğunu döner.
 */
export function getRouteWorkspaceGroup(pathname: string): WorkspaceGroup {
  const meta = getRouteMeta(pathname);
  if (meta?.workspaceGroup) {
    return meta.workspaceGroup;
  }

  // Exact set check
  if (COMMON_ROUTES.has(pathname)) {
    return "common";
  }

  if (OPERATIONAL_ROUTES.has(pathname)) {
    return "operational";
  }

  if (LOGISTICS_ROUTES.has(pathname)) {
    return "logistics";
  }

  // URL prefix check
  if (
    ["/profile", "/403", "/lock"].some(
      (prefix) => pathname === prefix || pathname.startsWith(prefix + "/")
    )
  ) {
    return "common";
  }

  if (
    [
      "/home",
      "/pos",
      "/tables",
      "/kds",
      "/orders",
      "/cash-sessions",
    ].some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))
  ) {
    return "operational";
  }

  if (
    [
      "/suppliers",
      "/supplier-pricing",
      "/order-suggestions",
      "/purchase-orders",
      "/goods-receipts",
      "/supplier-returns",
      "/stock-counts",
      "/stock-transfers",
      "/production-orders",
    ].some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))
  ) {
    return "logistics";
  }

  return "management";
}

// ── MERKEZÎ WORKSPACE GRUBU MATRİSİ ATAMASI ─────────────────────
for (const [path, meta] of Object.entries(ROUTE_REGISTRY)) {
  if (!meta.workspaceGroup) {
    meta.workspaceGroup = getRouteWorkspaceGroup(path);
  }
}

for (const mod of NAVIGATION_MODULES) {
  if (mod.subItems) {
    for (const sub of mod.subItems) {
      if (!sub.workspaceGroup) {
        sub.workspaceGroup = getRouteWorkspaceGroup(sub.path);
      }
    }
  }
  if (!mod.workspaceGroup) {
    if (mod.path) {
      mod.workspaceGroup = getRouteWorkspaceGroup(mod.path);
    } else if (mod.subItems && mod.subItems.length > 0) {
      mod.workspaceGroup = mod.subItems[0].workspaceGroup || 'management';
    } else {
      mod.workspaceGroup = 'management';
    }
  }
}
