import React, { Suspense, useState } from 'react';
import {
  createRouter,
  createRootRoute,
  createRoute,
  redirect,
  RouterProvider,
  Outlet,
  useNavigate,
  useLocation,
} from '@tanstack/react-router';
import { abpAuth, useAuthSnapshot } from './auth/authService';
import { useLocalization } from './context/AbpContext';
import Sidebar from './components/Sidebar';
import ErrorBoundary from './components/common/ErrorBoundary';
import { RestaurantProvider } from './context/RestaurantContext';

// Views
import LoginView from './views/auth/LoginView';
import AuthCallback from './auth/AuthCallback';
import LogoutCallback from './auth/LogoutCallback';
const DashboardView = React.lazy(() => import('./views/dashboard/DashboardView'));
const PosTerminalView = React.lazy(() => import('./views/pos/PosTerminalView'));
const KitchenDisplayView = React.lazy(() => import('./views/kds/KitchenDisplayView'));
const TableManagementView = React.lazy(() => import('./views/order/TableManagementView'));
const CategoryManagementView = React.lazy(() => import('./views/product/CategoryManagementView'));
const ProductManagementView = React.lazy(() => import('./views/product/ProductManagementView'));
const RecipeManagementView = React.lazy(() => import('./views/product/RecipeManagementView'));
const IngredientManagementView = React.lazy(() => import('./views/inventory/IngredientManagementView'));
const StockCountView = React.lazy(() => import('./views/inventory/StockCountView'));
const StockTransactionView = React.lazy(() => import('./views/inventory/StockTransactionView'));
const ProductionOrderView = React.lazy(() => import('./views/inventory/ProductionOrderView'));
const StockTransferView = React.lazy(() => import('./views/inventory/StockTransferView'));
const SupplierManagementView = React.lazy(() => import('./views/supplier/SupplierManagementView'));
const SupplierIngredientPricingView = React.lazy(() => import('./views/supplier/SupplierIngredientPricingView'));
const OrderSuggestionsView = React.lazy(() => import('./views/purchase/OrderSuggestionsView'));
const PurchaseOrderView = React.lazy(() => import('./views/purchase/PurchaseOrderView'));
const SettingsView = React.lazy(() => import('./views/settings/SettingsView'));
const AdminView = React.lazy(() => import('./views/admin/AdminView'));

// ── Yükleniyor Ekranı ───────────────────────────────────────────────────────
const LoadingScreen: React.FC = () => (
  <div style={{
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    gap: '1rem',
    color: '#a1a1aa',
    background: 'hsl(240 10% 3.9%)',
  }}>
    <div style={{
      width: '40px',
      height: '40px',
      border: '3px solid #27272a',
      borderTop: '3px solid #10b981',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite',
    }} />
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    <p style={{ fontSize: '0.9rem' }}>Yükleniyor...</p>
  </div>
);

import { Bell } from 'lucide-react';
import LanguageSelector from './components/common/LanguageSelector';
import OrganizationUnitSelector from './components/common/OrganizationUnitSelector';

// ── Korumalı Alan Layout Bileşeni ──────────────────────────────────────────
// Kimlik doğrulama kontrolü artık render sırasında değil, protectedLayoutRoute'un
// beforeLoad guard'ında (bkz. aşağı) yapılıyor; bu component'e ulaşıldığında
// kullanıcının zaten oturum açmış olduğu garanti edilmiştir.
const ProtectedLayout: React.FC = () => {
  const { user } = useAuthSnapshot();
  const { l, currentLanguage } = useLocalization();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();

  const getPageTitle = (path: string) => {
    switch (path) {
      case '/dashboard': return l('Dashboard', 'Genel Bakış');
      case '/products': return l('Products', 'Ürün - Fiyat Yönetimi');
      case '/categories': return l('ProductCategories', 'Kategori Yönetimi');
      case '/recipes': return l('Recipes', 'Reçete Yönetimi');
      case '/tables': return l('Tables', 'Masa Düzeni & Salon');
      case '/pos': return l('PosTerminal', 'POS Sipariş Ekranı');
      case '/kds': return l('KitchenDisplay', 'Mutfak Ekranı (KDS)');
      case '/ingredients': return l('Ingredients', 'Stok & Envanter Takibi');
      case '/stock-transactions': return l('StockTransactions', 'Stok Hareketleri & Raporlar');
      case '/stock-transfers': return l('StockTransfers', 'Stok Transferleri');
      case '/stock-counts': return l('StockCounts', 'Stok Sayımı');
      case '/production-orders': return l('ProductionOrders', 'Üretim Emirleri');
      case '/suppliers': return l('Suppliers', 'Mal Kabul & Tedarikçiler');
      case '/supplier-pricing': return l('SupplierPricing', 'Tedarikçi Fiyat Listesi');
      case '/purchase-orders': return l('PurchaseOrders', 'Satın Alma Siparişleri');
      case '/order-suggestions': return l('OrderSuggestions', 'Otomatik Sipariş Önerileri');
      case '/settings': return l('Settings', 'Sistem Ayarları');
      case '/admin': return l('AdminManagement', 'Kullanıcı & Rol Yönetimi');
      default: return l('Dashboard', 'Genel Bakış');
    }
  };

  const localeCode = currentLanguage === 'en' ? 'en-US' : currentLanguage === 'ru' ? 'ru-RU' : 'tr-TR';
  const currentDateStr = new Date().toLocaleDateString(localeCode, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  });

  return (
    <RestaurantProvider>
      <div className="app-container">
        <Sidebar
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          user={user}
        />
        <div className="app-main-wrapper">
          {/* Top Header Bar matching mockup */}
          <header className="top-header">
            <div className="top-header-title">
              <span style={{ fontSize: '1.05rem', fontWeight: 800 }}>{getPageTitle(location.pathname)}</span>
              <span style={{ color: '#CBD5E1', margin: '0 0.25rem' }}>|</span>
              <span className="top-header-date">{currentDateStr}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <OrganizationUnitSelector variant="navbar" />
              <LanguageSelector />
              <button
                type="button"
                className="btn btn-outline btn-icon"
                style={{ borderRadius: '8px', width: '36px', height: '36px', padding: 0 }}
                title="Bildirimler"
              >
                <Bell size={16} color="#64748B" />
              </button>
            </div>
          </header>

          <main className="main-content">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </RestaurantProvider>
  );
};

// ── Rotalar ve TanStack Router Ağacı ────────────────────────────────────────
const rootRoute = createRootRoute({
  component: Outlet,
});

// abpAuth.init() normalde localStorage'dan hızlıca okuyup döner, ama beklenmedik bir
// durumda (ör. bfcache'ten dönmüş yarım kalmış bir promise, tarayıcı tuhaflığı) hiç
// çözülmezse route guard'ı sonsuza dek "pendingComponent" (LoadingScreen) ekranında
// asılı kalır ve uygulama hiçbir yere gidemez. Bu güvenlik sınırı, N saniye içinde
// yanıt gelmezse oturumu "yok" varsayıp akışın devam etmesini garanti eder.
async function initAuthWithTimeout(timeoutMs = 6000) {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  return Promise.race([abpAuth.init(), timeout]);
}

// Zaten oturum açmış bir kullanıcı /login'e giderse ana sayfaya yönlendir.
// Render sırasında <Navigate> döndürmek yerine beforeLoad'da yapılır: böylece
// karar, component hiç mount olmadan, tek ve tutarlı bir kaynaktan (abpAuth.init())
// verilir — birden fazla bağımsız useAuthSnapshot() örneğinin aynı anda farklı
// auth durumu görüp render döngüsüne girmesi ihtimali ortadan kalkar.
async function guestOnlyGuard() {
  const snapshot = await initAuthWithTimeout();
  if (snapshot?.isAuthenticated) {
    throw redirect({ to: '/' });
  }
}

// Korunan alana giden her rota için: oturum yoksa login'e yönlendir.
async function requireAuthGuard() {
  const snapshot = await initAuthWithTimeout();
  if (!snapshot?.isAuthenticated) {
    throw redirect({ to: '/login' });
  }
}

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  beforeLoad: guestOnlyGuard,
  pendingComponent: LoadingScreen,
  component: LoginView,
});

const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth/callback',
  component: AuthCallback,
});

const logoutCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth/logout-callback',
  component: LogoutCallback,
});

const protectedLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'protected',
  beforeLoad: requireAuthGuard,
  pendingComponent: LoadingScreen,
  component: ProtectedLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/dashboard' });
  },
});

const DashboardRouteComponent: React.FC = () => {
  const navigate = useNavigate();
  return <DashboardView onNavigate={(tab) => navigate({ to: `/${tab}` })} />;
};

const dashboardRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/dashboard',
  component: DashboardRouteComponent,
});

const posRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/pos',
  component: PosTerminalView,
});

const kdsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/kds',
  component: KitchenDisplayView,
});

const tablesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/tables',
  component: TableManagementView,
});

const categoriesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/categories',
  component: CategoryManagementView,
});

const ingredientsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/ingredients',
  component: IngredientManagementView,
});

const suppliersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/suppliers',
  component: SupplierManagementView,
});

const supplierPricingRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/supplier-pricing',
  component: SupplierIngredientPricingView,
});

const orderSuggestionsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/order-suggestions',
  component: OrderSuggestionsView,
});

const purchaseOrdersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/purchase-orders',
  component: PurchaseOrderView,
});

const stockTransfersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/stock-transfers',
  component: StockTransferView,
});

const stockCountsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/stock-counts',
  component: StockCountView,
});

const stockTransactionsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/stock-transactions',
  component: StockTransactionView,
});

const productionOrdersRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/production-orders',
  component: ProductionOrderView,
});

const productsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/products',
  component: ProductManagementView,
});

const recipesRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/recipes',
  component: RecipeManagementView,
});

const settingsRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/settings',
  component: SettingsView,
});

const adminRoute = createRoute({
  getParentRoute: () => protectedLayoutRoute,
  path: '/admin',
  component: AdminView,
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  authCallbackRoute,
  logoutCallbackRoute,
  protectedLayoutRoute.addChildren([
    indexRoute,
    dashboardRoute,
    posRoute,
    kdsRoute,
    tablesRoute,
    categoriesRoute,
    ingredientsRoute,
    suppliersRoute,
    supplierPricingRoute,
    orderSuggestionsRoute,
    purchaseOrdersRoute,
    stockTransfersRoute,
    stockCountsRoute,
    stockTransactionsRoute,
    productionOrdersRoute,
    productsRoute,
    recipesRoute,
    settingsRoute,
    adminRoute,
  ]),
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export const AppRouter: React.FC = () => {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <RouterProvider router={router} />
    </Suspense>
  );
};
