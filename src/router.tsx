import React, { useState } from 'react';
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
import Sidebar from './components/Sidebar';
import ErrorBoundary from './components/common/ErrorBoundary';
import { RestaurantProvider } from './context/RestaurantContext';

// Views
import LoginView from './views/auth/LoginView';
import AuthCallback from './auth/AuthCallback';
import DashboardView from './views/dashboard/DashboardView';
import PosTerminalView from './views/pos/PosTerminalView';
import KitchenDisplayView from './views/kds/KitchenDisplayView';
import TableManagementView from './views/order/TableManagementView';
import CategoryManagementView from './views/product/CategoryManagementView';
import ProductManagementView from './views/product/ProductManagementView';
import RecipeManagementView from './views/product/RecipeManagementView';
import IngredientManagementView from './views/inventory/IngredientManagementView';
import StockCountView from './views/inventory/StockCountView';
import StockTransactionView from './views/inventory/StockTransactionView';
import ProductionOrderView from './views/inventory/ProductionOrderView';
import StockTransferView from './views/inventory/StockTransferView';
import SupplierManagementView from './views/supplier/SupplierManagementView';
import SupplierIngredientPricingView from './views/supplier/SupplierIngredientPricingView';
import OrderSuggestionsView from './views/purchase/OrderSuggestionsView';
import PurchaseOrderView from './views/purchase/PurchaseOrderView';
import SettingsView from './views/settings/SettingsView';
import AdminView from './views/admin/AdminView';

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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();

  const getPageTitle = (path: string) => {
    switch (path) {
      case '/dashboard': return 'Genel Bakış';
      case '/products': return 'Ürün - Fiyat Yönetimi';
      case '/categories': return 'Kategori Yönetimi';
      case '/recipes': return 'Reçete Yönetimi';
      case '/tables': return 'Masa Düzeni & Salon';
      case '/pos': return 'POS Sipariş Ekranı';
      case '/kds': return 'Mutfak Ekranı (KDS)';
      case '/ingredients': return 'Stok & Envanter Takibi';
      case '/stock-transactions': return 'Stok Hareketleri & Raporlar';
      case '/stock-transfers': return 'Stok Transferleri';
      case '/stock-counts': return 'Stok Sayımı';
      case '/production-orders': return 'Üretim Emirleri';
      case '/suppliers': return 'Mal Kabul & Tedarikçiler';
      case '/supplier-pricing': return 'Tedarikçi Fiyat Listesi';
      case '/purchase-orders': return 'Satın Alma Siparişleri';
      case '/order-suggestions': return 'Otomatik Sipariş Önerileri';
      default: return 'Genel Bakış';
    }
  };

  const currentDateStr = new Date().toLocaleDateString('tr-TR', {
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

// Zaten oturum açmış bir kullanıcı /login'e giderse ana sayfaya yönlendir.
// Render sırasında <Navigate> döndürmek yerine beforeLoad'da yapılır: böylece
// karar, component hiç mount olmadan, tek ve tutarlı bir kaynaktan (abpAuth.init())
// verilir — birden fazla bağımsız useAuthSnapshot() örneğinin aynı anda farklı
// auth durumu görüp render döngüsüne girmesi ihtimali ortadan kalkar.
async function guestOnlyGuard() {
  const snapshot = await abpAuth.init();
  if (snapshot.isAuthenticated) {
    throw redirect({ to: '/' });
  }
}

// Korunan alana giden her rota için: oturum yoksa login'e yönlendir.
async function requireAuthGuard() {
  const snapshot = await abpAuth.init();
  if (!snapshot.isAuthenticated) {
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
  return <RouterProvider router={router} />;
};
