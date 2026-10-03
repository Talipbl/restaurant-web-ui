import React, { Suspense, useState, useEffect } from "react";
import {
  createRouter,
  createRootRoute,
  createRoute,
  redirect,
  RouterProvider,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { login, useAuthSnapshot } from "./auth/authService";
import { fetchApplicationConfiguration } from "./api/abpConfigService";
import { useLocalization, usePermission } from "./context/AbpContext";
import i18n from "./lib/i18n/i18n";
import queryClient from "./api/queryClient";
import userPinService from "./api/services/shared/userPinService";
import { USER_PIN_STATUS_QUERY_KEY } from "./api/pinStatusQueryKey";
import { isPinResetPending } from "./state/pinResetFlag";
import Sidebar from "./components/Sidebar";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { RestaurantProvider } from "./context/RestaurantContext";
import Breadcrumbs from "./components/common/Breadcrumbs";
import ForbiddenView from "./views/common/ForbiddenView";
import { getRouteMeta, isVisibleToAudience } from "./config/navigation";
import {
  canAccessHostTenantManagement,
  isHostUser,
  HOST_PERMISSIONS,
} from "./auth/hostAuthorization";
import { Bell, PanelLeft, Sun, Moon, Monitor } from "lucide-react";
import LanguageSelector from "./components/common/LanguageSelector";
import OrganizationUnitSelector from "./components/common/OrganizationUnitSelector";
import QuickAccessMenu from "./components/common/QuickAccessMenu";
import BranchFreezeAlert from "./components/common/BranchFreezeAlert";
import SessionLockOverlay from "./components/common/SessionLockOverlay";
import { useInactivityAutoLock } from "./hooks/useInactivityAutoLock";
import { ThemeProvider, useTheme } from "./context/ThemeContext";

// Views
import SetPinView from "./views/auth/SetPinView";
const OnboardingWizardView = React.lazy(
  () => import("./views/onboarding/OnboardingWizardView"),
);
import ResetPinView from "./views/auth/ResetPinView";
import LockView from "./views/auth/LockView";
import BoxLoginView from "./views/auth/BoxLoginView";
import { isBoxEnvironment } from "./config/env";
const DashboardView = React.lazy(
  () => import("./views/dashboard/DashboardView"),
);
const TenantManagementView = React.lazy(
  () => import("./views/tenant/TenantManagementView"),
);
const TenantDetailView = React.lazy(
  () => import("./views/tenant/TenantDetailView"),
);
const HostDashboardView = React.lazy(
  () => import("./views/host/HostDashboardView"),
);
const QuotaUsageReportView = React.lazy(
  () => import("./views/host/QuotaUsageReportView"),
);
const ModuleAdoptionReportView = React.lazy(
  () => import("./views/host/ModuleAdoptionReportView"),
);
const HostFeaturesView = React.lazy(
  () => import("./views/host/HostFeaturesView"),
);
const HostSettingsView = React.lazy(
  () => import("./views/host/HostSettingsView"),
);
const PosTerminalView = React.lazy(() => import("./views/pos/PosTerminalView"));
const KitchenDisplayView = React.lazy(
  () => import("./views/kds/KitchenDisplayView"),
);
const DailyOperationsView = React.lazy(
  () => import("./views/operations/DailyOperationsView"),
);
const CashSessionView = React.lazy(
  () => import("./views/operations/CashSessionView"),
);
const CashSessionReportView = React.lazy(
  () => import("./views/operations/CashSessionReportView"),
);
const DayEndReportView = React.lazy(() => import("./views/operations/DayEndReportView"));
const TableManagementView = React.lazy(
  () => import("./views/order/TableManagementView"),
);
const OrderListView = React.lazy(() => import("./views/order/OrderListView"));
const OrderReportView = React.lazy(() => import("./views/order/OrderReportView"));
const HourlySalesDensityView = React.lazy(() => import("./views/order/HourlySalesDensityView"));
const SalesReportView = React.lazy(() => import("./views/reports/SalesReportView"));
const TableEfficiencyView = React.lazy(() => import("./views/reports/TableEfficiencyView"));
const VoidCompWasteReportView = React.lazy(() => import("./views/reports/VoidCompWasteReportView"));
const StaffPerformanceView = React.lazy(() => import("./views/reports/StaffPerformanceView"));
const KitchenPerformanceView = React.lazy(() => import("./views/reports/KitchenPerformanceView"));
const TipReportView = React.lazy(() => import("./views/reports/TipReportView"));
const CampaignUsageReportView = React.lazy(() => import("./views/reports/CampaignUsageReportView"));
const OrderDetailView = React.lazy(
  () => import("./views/order/OrderDetailView"),
);
const CategoryManagementView = React.lazy(
  () => import("./views/product/CategoryManagementView"),
);
const DepartmentManagementView = React.lazy(
  () => import("./views/product/DepartmentManagementView"),
);
const ModifierGroupManagementView = React.lazy(
  () => import("./views/product/ModifierGroupManagementView"),
);
const MenuManagementView = React.lazy(
  () => import("./views/product/MenuManagementView"),
);
const CampaignManagementView = React.lazy(
  () => import("./views/product/CampaignManagementView"),
);
const ProductManagementView = React.lazy(
  () => import("./views/product/ProductManagementView"),
);
const RecipeManagementView = React.lazy(
  () => import("./views/product/RecipeManagementView"),
);
const RecipeFormView = React.lazy(
  () => import("./views/product/RecipeFormView"),
);
const IngredientManagementView = React.lazy(
  () => import("./views/inventory/IngredientManagementView"),
);
const IngredientFormView = React.lazy(
  () => import("./views/inventory/IngredientFormView"),
);
const LowStockRiskView = React.lazy(
  () => import("./views/inventory/LowStockRiskView"),
);
const ExpiringBatchesView = React.lazy(
  () => import("./views/inventory/ExpiringBatchesView"),
);
const StockCountView = React.lazy(
  () => import("./views/inventory/StockCountView"),
);
const StockTransactionView = React.lazy(
  () => import("./views/inventory/StockTransactionView"),
);
const ProductionOrderView = React.lazy(
  () => import("./views/inventory/ProductionOrderView"),
);
const StockTransferView = React.lazy(
  () => import("./views/inventory/StockTransferView"),
);
const SupplierManagementView = React.lazy(
  () => import("./views/supplier/SupplierManagementView"),
);
const SupplierIngredientPricingView = React.lazy(
  () => import("./views/supplier/SupplierIngredientPricingView"),
);
const OrderSuggestionsView = React.lazy(
  () => import("./views/purchase/OrderSuggestionsView"),
);
const PurchaseOrderView = React.lazy(
  () => import("./views/purchase/PurchaseOrderView"),
);
const GoodsReceiptView = React.lazy(
  () => import("./views/purchase/GoodsReceiptView"),
);
const SupplierReturnView = React.lazy(
  () => import("./views/purchase/SupplierReturnView"),
);
const ReportsView = React.lazy(() => import("./views/reports/ReportsView"));
const ProfileView = React.lazy(() => import("./views/account/ProfileView"));
const SettingsView = React.lazy(() => import("./views/settings/SettingsView"));
const BusinessProfileView = React.lazy(
  () => import("./views/settings/BusinessProfileView"),
);
const AdminView = React.lazy(() => import("./views/admin/AdminView"));
const OrganizationUnitManagementView = React.lazy(
  () => import("./views/admin/OrganizationUnitManagementView"),
);
const UserManagementView = React.lazy(
  () => import("./views/admin/UserManagementView"),
);
const RoleManagementView = React.lazy(
  () => import("./views/admin/RoleManagementView"),
);
const SyncExceptionManagementView = React.lazy(
  () => import("./views/admin/sync/SyncExceptionManagementView"),
);
const BranchBoxPortalView = React.lazy(
  () => import("./views/admin/branch-boxes/BranchBoxPortalView"),
);
const BranchDevicesView = React.lazy(
  () => import("./views/admin/devices/BranchDevicesView"),
);
const HostBranchBoxPortalView = React.lazy(
  () => import("./views/host/branch-boxes/HostBranchBoxPortalView"),
);
const HostBranchBoxRolloutPortalView = React.lazy(
  () => import("./views/host/rollouts/HostBranchBoxRolloutPortalView"),
);

// ── Yükleniyor Ekranı ───────────────────────────────────────────────────────
const LoadingScreen: React.FC = () => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      height: "100vh",
      gap: "1rem",
      color: "#a1a1aa",
      background: "hsl(240 10% 3.9%)",
    }}
  >
    <div
      style={{
        width: "40px",
        height: "40px",
        border: "3px solid #27272a",
        borderTop: "3px solid #10b981",
        borderRadius: "50%",
        animation: "spin 0.8s linear infinite",
      }}
    />
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    <p style={{ fontSize: "0.9rem" }}>{i18n.t('Loading', { defaultValue: 'Yükleniyor...' })}</p>
  </div>
);

import ThemeToggle from "./components/common/ThemeToggle";

// Hareketsizlik durumunda otomatik kilit kapısı
const SessionLockGate: React.FC = () => {
  const { warningSecondsLeft, extendSession } = useInactivityAutoLock();
  return <SessionLockOverlay warningSecondsLeft={warningSecondsLeft} onExtendSession={extendSession} />;
};

// ── Korumalı Alan Layout Bileşeni ──────────────────────────────────────────
const ProtectedLayoutContent: React.FC = () => {
  const { user } = useAuthSnapshot();
  const { l, currentLanguage } = useLocalization();
  const { can } = usePermission();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("gusto_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("gusto_sidebar_collapsed", String(next));
      } catch { }
      return next;
    });
  };

  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const meta = getRouteMeta(pathname);
  // Hedef sayfa izin ve kitle kontrolü
  const isUnauthorized = Boolean(
    (meta?.requiredPermission && !can(meta.requiredPermission)) ||
    (meta && !isVisibleToAudience(meta.audience, isHostUser(user))),
  );
  const currentTitle = meta
    ? l(meta.titleKey, meta.defaultTitle)
    : l("Dashboard", "Genel Bakış");

  useEffect(() => {
    document.title = `GustoERP | ${currentTitle}`;
  }, [currentTitle]);

  const localeCode =
    currentLanguage === "en"
      ? "en-US"
      : currentLanguage === "ru"
        ? "ru-RU"
        : "tr-TR";
  const currentDateStr = new Date().toLocaleDateString(localeCode, {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  });

  return (
    <RestaurantProvider>
      <SessionLockGate />
      <div
        className={`app-container ${isSidebarCollapsed ? "sidebar-collapsed" : ""}`}
      >
        <Sidebar
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          user={user}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
        />
        <div className="app-main-wrapper">
          {/* Top Header Bar matching mockup */}
          <header
            className="top-header"
            style={{
              height: "auto",
              minHeight: "64px",
              padding: "0.75rem 1.25rem",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
            >
              <button
                type="button"
                className="btn btn-outline btn-icon desktop-header-sidebar-toggle"
                onClick={handleToggleSidebarCollapse}
                title={
                  isSidebarCollapsed
                    ? l("ExpandSidebar", "Menüyü Genişlet")
                    : l("CollapseSidebar", "Menüyü Daralt")
                }
                aria-label="Toggle Sidebar"
                style={{
                  borderRadius: "8px",
                  width: "36px",
                  height: "36px",
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <PanelLeft size={18} color="#64748B" />
              </button>
              <Breadcrumbs />
            </div>
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}
            >
              {!isHostUser(user) && <OrganizationUnitSelector variant="navbar" />}
              {!isHostUser(user) && <QuickAccessMenu />}
              <LanguageSelector />
              <button
                type="button"
                className="btn btn-outline btn-icon"
                style={{
                  borderRadius: "8px",
                  width: "36px",
                  height: "36px",
                  padding: 0,
                }}
                title={l("Notifications", "Bildirimler")}
              >
                <Bell size={16} color="#64748B" />
              </button>
              <ThemeToggle />
            </div>
          </header>

          {!isHostUser(user) && <BranchFreezeAlert />}

          <main className="main-content">
            <ErrorBoundary>
              {isUnauthorized ? (
                <ForbiddenView requiredPermission={meta?.requiredPermission} />
              ) : (
                <Outlet />
              )}
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </RestaurantProvider>
  );
};

const ProtectedLayout: React.FC = () => (
  <ThemeProvider>
    <ProtectedLayoutContent />
  </ThemeProvider>
);

// ── Rotalar ve TanStack Router Ağacı ────────────────────────────────────────
const rootRoute = createRootRoute({
  component: Outlet,
});

// Oturum durumu artık OIDC snapshot'ı değil, /api/abp/application-configuration
// yanıtındaki currentUser. react-query'nin cache'i üzerinden okunuyor (fetchPinStatus ile aynı
// desen) - ardışık route geçişlerinde her seferinde yeniden istek atılmasını önlüyor.
const CURRENT_USER_QUERY_KEY = ["currentUser"];

async function fetchApplicationConfigurationCached() {
  return queryClient.fetchQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: () => fetchApplicationConfiguration(),
    staleTime: 60 * 1000,
  });
}

async function fetchCurrentUserCached() {
  const config = await fetchApplicationConfigurationCached();
  return config.currentUser;
}

/** Girişi olmayan kullanıcı, React'in kendi /login rotası yerine
 * doğrudan Razor login sayfasına tam sayfa yönlendirmeyle gönderilir. login() window.location
 * ile gerçek bir navigasyon başlattığı için, TanStack Router'ın devam eden navigasyonunu
 * durdurmak amacıyla asla çözülmeyen bir promise ile bekletiliyor. */
async function requireAuthGuard() {
  const user = await fetchCurrentUserCached();
  if (!user?.isAuthenticated) {
    login();
    await new Promise<never>(() => { });
  }
}

/** PIN durumu sorgulama. */
async function fetchPinStatus() {
  return queryClient.fetchQuery({
    queryKey: USER_PIN_STATUS_QUERY_KEY,
    queryFn: () => userPinService.getStatus(),
    staleTime: 5 * 60 * 1000,
  });
}

async function requirePinGuard() {
  // Host kullanıcıları PIN zorunluluğundan muaftır.
  const user = await fetchCurrentUserCached();
  if (isHostUser(user)) {
    return;
  }

  const status = await fetchPinStatus();
  if (!status.hasPin) {
    throw redirect({ to: "/set-pin" });
  }
}

/** Rota kitle erişim kontrolü. */
async function requireAudienceGuard(pathname: string) {
  const user = await fetchCurrentUserCached();
  const isHost = isHostUser(user);
  const meta = getRouteMeta(pathname);

  if (!meta) {
    return;
  }

  if (!isVisibleToAudience(meta.audience, isHost)) {
    throw redirect({ to: isHost ? "/host" : "/403" });
  }
}

async function protectedLayoutGuard({ location }: { location: { pathname: string } }) {
  await requireAuthGuard();
  await requirePinGuard();
  await requireAudienceGuard(location.pathname);
}

async function requireHostTenantManagementGuard() {
  const config = await fetchApplicationConfigurationCached();
  const isAllowed = canAccessHostTenantManagement(
    config.currentUser,
    (permission) => Boolean(config.auth.grantedPolicies[permission]),
  );

  if (!isAllowed) {
    throw redirect({ to: "/403" });
  }
}

async function setPinGuard() {
  await requireAuthGuard();

  const status = await fetchPinStatus();
  if (status.hasPin) {
    throw redirect({ to: "/" });
  }
}

/** PIN sıfırlama rotası kontrolü. */
async function resetPinGuard() {
  await requireAuthGuard();

  if (!isPinResetPending()) {
    throw redirect({ to: "/" });
  }
}

const setPinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/set-pin",
  beforeLoad: setPinGuard,
  pendingComponent: LoadingScreen,
  component: SetPinView,
});

const resetPinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reset-pin",
  beforeLoad: resetPinGuard,
  pendingComponent: LoadingScreen,
  component: ResetPinView,
});

// Kurulum sihirbazı rotası (korumalı layout dışında bağımsız tam ekran)
const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/onboarding",
  beforeLoad: requireAuthGuard,
  pendingComponent: LoadingScreen,
  component: OnboardingWizardView,
});

const lockRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/lock",
  pendingComponent: LoadingScreen,
  component: LockView,
});

/**
 * Kutunun giriş ekranı. Anonim erişilebilir olmak ZORUNDA: buraya gelen kullanıcının henüz
 * oturumu yoktur ve bir auth guard'ı bu rotayı da korursa login() tekrar buraya yönlendirip
 * sonsuz döngü kurar (FED-160'ta bulut hattında aynısı yaşandı).
 *
 * Bulutta giriş Razor sayfasındadır; oraya ait olan kullanıcının bu rotada işi yoktur.
 */
const boxLoginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  beforeLoad: () => {
    if (!isBoxEnvironment()) {
      throw redirect({ to: "/" });
    }
  },
  pendingComponent: LoadingScreen,
  component: BoxLoginView,
});

const protectedLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "protected",
  beforeLoad: protectedLayoutGuard,
  pendingComponent: LoadingScreen,
  component: ProtectedLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/",
  beforeLoad: async () => {
    // Giriş sonrası varsayılan yönlendirme
    const user = await fetchCurrentUserCached();
    throw redirect({ to: isHostUser(user) ? "/host" : "/dashboard" });
  },
});

const DashboardRouteComponent: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  return <DashboardView onNavigate={(tab) => navigate({ to: `/${tab}` })} />;
};

const dashboardRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/dashboard",
  component: DashboardRouteComponent,
});

const posRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/pos",
  component: PosTerminalView,
});

const kdsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/kds",
  component: KitchenDisplayView,
});

const dailyOperationsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/daily-operations",
  component: DailyOperationsView,
});

const cashSessionsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/cash-sessions",
  component: CashSessionView,
});


const cashSessionReportsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/cash-sessions",
  component: CashSessionReportView,
});

const dayEndReportsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/day-end",
  component: DayEndReportView,
});

const tablesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/tables",
  component: TableManagementView,
});

const ordersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/orders",
  component: OrderListView,
});

const orderReportsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/orders",
  component: OrderReportView,
});

const hourlySalesDensityRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/hourly-sales-density",
  component: HourlySalesDensityView,
});

const salesReportRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/sales", component: SalesReportView
});

const tableEfficiencyRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/table-efficiency",
  component: TableEfficiencyView
});

const voidCompWasteReportRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/void-comp-waste",
  component: VoidCompWasteReportView
});

const staffPerformanceRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/staff-performance",
  component: StaffPerformanceView
});

const kitchenPerformanceRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/kitchen-performance",
  component: KitchenPerformanceView
});

const tipReportRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/tips",
  component: TipReportView
});

const campaignUsageReportRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports/campaign-usage",
  component: CampaignUsageReportView
});

const orderDetailRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/orders/$id",
  component: OrderDetailView,
});

const categoriesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/categories",
  component: CategoryManagementView,
});

const departmentsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/departments",
  component: DepartmentManagementView,
});

const ingredientsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/ingredients",
  component: IngredientManagementView,
});

const ingredientNewRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/ingredients/new",
  component: IngredientFormView,
});

const ingredientEditRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/ingredients/$id/edit",
  component: IngredientFormView,
});

const lowStockRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/low-stock",
  component: LowStockRiskView,
});

const expiringBatchesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/expiring-batches",
  component: ExpiringBatchesView,
});

const suppliersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/suppliers",
  component: SupplierManagementView,
});

const supplierPricingRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/supplier-pricing",
  component: SupplierIngredientPricingView,
});

const orderSuggestionsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/order-suggestions",
  component: OrderSuggestionsView,
});

const purchaseOrdersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/purchase-orders",
  component: PurchaseOrderView,
});
const goodsReceiptsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/goods-receipts",
  component: GoodsReceiptView,
});

const newGoodsReceiptRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/goods-receipts/new",
  component: GoodsReceiptView,
});

const supplierReturnsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/supplier-returns",
  component: SupplierReturnView,
});

const stockTransfersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/stock-transfers",
  component: StockTransferView,
});

const stockCountsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/stock-counts",
  component: StockCountView,
});

const stockTransactionsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/stock-transactions",
  component: StockTransactionView,
});

const productionOrdersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/production-orders",
  component: ProductionOrderView,
});

const modifierGroupsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/modifier-groups",
  component: ModifierGroupManagementView,
});

const menusRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/menus",
  component: MenuManagementView,
});

const campaignsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/campaigns",
  component: CampaignManagementView,
});

const productsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/products",
  component: ProductManagementView,
});

const recipesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/recipes",
  component: RecipeManagementView,
});

const recipeNewRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/recipes/new",
  component: () => <RecipeFormView mode="create" />,
});

const recipeEditRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/recipes/$recipeId/edit",
  component: () => {
    const params = recipeEditRoute.useParams();
    return <RecipeFormView mode="edit" recipeId={params.recipeId} />;
  },
});

const reportsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/reports",
  component: ReportsView,
});

const forbiddenRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/403",
  component: ForbiddenView,
});

const tenantsAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/tenants",
  beforeLoad: requireHostTenantManagementGuard,
  component: TenantManagementView,
});

const tenantDetailAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/tenants/$tenantId",
  beforeLoad: requireHostTenantManagementGuard,
  component: () => {
    const params = tenantDetailAdminRoute.useParams();
    return <TenantDetailView tenantId={params.tenantId} />;
  },
});

/** Host rotaları için yetki kontrol fabrikası. */
function createHostGuard(requiredPermission?: string) {
  return async () => {
    const config = await fetchApplicationConfigurationCached();

    if (!isHostUser(config.currentUser)) {
      throw redirect({ to: "/403" });
    }

    if (
      requiredPermission &&
      !config.auth.grantedPolicies[requiredPermission]
    ) {
      throw redirect({ to: "/403" });
    }
  };
}

const hostDashboardRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host",
  beforeLoad: createHostGuard(),
  component: HostDashboardView,
});

const hostQuotaUsageReportRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host/reports/quota-usage",
  beforeLoad: createHostGuard(HOST_PERMISSIONS.tenantQuotas.default),
  component: QuotaUsageReportView,
});

const hostModuleAdoptionReportRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host/reports/module-adoption",
  beforeLoad: createHostGuard(HOST_PERMISSIONS.tenantQuotas.default),
  component: ModuleAdoptionReportView,
});

const hostFeaturesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host/features",
  beforeLoad: createHostGuard(HOST_PERMISSIONS.features.manageHostFeatures),
  component: HostFeaturesView,
});

const hostSettingsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host/settings",
  beforeLoad: createHostGuard(),
  component: HostSettingsView,
});

// Profil HER kullanıcı için erişilebilirdir - izin gerektirmez (kendi hesabı) ve host da
// kendi parolasını buradan değiştirir; bu yüzden ROUTE_REGISTRY'de audience "both".
const profileRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/profile",
  component: ProfileView,
});

const settingsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/settings",
  component: SettingsView,
});

// Ayarlar › İşletme Profili rotası
const businessProfileRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/settings/business-profile",
  component: BusinessProfileView,
});

const adminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin",
  component: AdminView,
});

const organizationUnitsAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/organization-units",
  component: OrganizationUnitManagementView,
});

const usersAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/users",
  component: UserManagementView,
});

const rolesAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/roles",
  component: RoleManagementView,
});

const syncExceptionsAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/sync-exceptions",
  component: SyncExceptionManagementView,
});

const branchBoxesAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/branch-boxes",
  component: BranchBoxPortalView,
});

const devicesAdminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/admin/devices",
  component: BranchDevicesView,
});

const hostBranchBoxesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host/branch-boxes",
  component: HostBranchBoxPortalView,
});

const hostBranchBoxRolloutsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: "/host/branch-box-rollouts",
  component: HostBranchBoxRolloutPortalView,
});

const routeTree = rootRoute.addChildren([
  onboardingRoute,
  setPinRoute,
  resetPinRoute,
  lockRoute,
  boxLoginRoute,
  protectedLayoutRoute.addChildren([
    indexRoute,
    dashboardRoute,
    posRoute,
    kdsRoute,
    dailyOperationsRoute,
    cashSessionsRoute,
    cashSessionReportsRoute,
    dayEndReportsRoute,
    tablesRoute,
    ordersRoute,
    orderReportsRoute,
    hourlySalesDensityRoute,
    salesReportRoute,
    tableEfficiencyRoute,
    voidCompWasteReportRoute,
    staffPerformanceRoute,
    kitchenPerformanceRoute,
    tipReportRoute,
    campaignUsageReportRoute,
    orderDetailRoute,
    categoriesRoute,
    departmentsRoute,
    ingredientsRoute,
    ingredientNewRoute,
    ingredientEditRoute,
    lowStockRoute,
    expiringBatchesRoute,
    suppliersRoute,
    supplierPricingRoute,
    orderSuggestionsRoute,
    purchaseOrdersRoute,
    goodsReceiptsRoute,
    newGoodsReceiptRoute,
    supplierReturnsRoute,
    stockTransfersRoute,
    stockCountsRoute,
    stockTransactionsRoute,
    productionOrdersRoute,
    modifierGroupsRoute,
    menusRoute,
    campaignsRoute,
    productsRoute,
    recipesRoute,
    recipeNewRoute,
    recipeEditRoute,
    reportsRoute,
    forbiddenRoute,
    tenantsAdminRoute,
    tenantDetailAdminRoute,
    hostDashboardRoute,
    hostQuotaUsageReportRoute,
    hostModuleAdoptionReportRoute,
    hostFeaturesRoute,
    hostSettingsRoute,
    profileRoute,
    settingsRoute,
    businessProfileRoute,
    adminRoute,
    organizationUnitsAdminRoute,
    usersAdminRoute,
    rolesAdminRoute,
    syncExceptionsAdminRoute,
    branchBoxesAdminRoute,
    devicesAdminRoute,
    hostBranchBoxesRoute,
    hostBranchBoxRolloutsRoute,
  ]),
]);

// Same-origin `/app` altında servis ediliyor.
export const router = createRouter({ routeTree, basepath: '/app' } as any);

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export const AppRouter: React.FC = () => {
  const { l } = useLocalization();
  return (
    <Suspense fallback={<LoadingScreen />}>
      <RouterProvider router={router} />
    </Suspense>
  );
};
