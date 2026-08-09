import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { User } from 'oidc-client-ts';
import { getUser, userManager } from './auth/authService';
import AuthCallback from './auth/AuthCallback';
import LoginPage from './components/LoginPage';
import Sidebar from './components/Sidebar';
import CategoryManagement from './components/CategoryManagement';
import IngredientManagement from './components/IngredientManagement';
import ProductManagement from './components/ProductManagement';
import RecipeManagement from './components/RecipeManagement';
import TableManagement from './components/TableManagement';
import KitchenDisplayView from './components/kds/KitchenDisplayView';
import SupplierManagement from './components/suppliers/SupplierManagement';
import OrderSuggestionsView from './components/purchase/OrderSuggestionsView';
import PurchaseOrderManagement from './components/purchase/PurchaseOrderManagement';
import StockCountManagement from './components/inventory/StockCountManagement';
import StockTransactionHistory from './components/inventory/StockTransactionHistory';
import ProductionOrderManagement from './components/inventory/ProductionOrderManagement';
import DashboardAnalytics from './components/dashboard/DashboardAnalytics';
import { RestaurantProvider, useRestaurant } from './context/RestaurantContext';
import { AbpProvider } from './context/AbpContext';
import PosTerminalView from './components/pos/PosTerminalView';

// ── Korunan alan (auth gerektiren) ────────────────────────────────────────
const Dashboard: React.FC<{ user: User }> = ({ user }) => {
  // Sayfa yenilendiğinde kalınan aktif sekmeyi restore et
  const [activeTabState, setActiveTabState] = useState<string>(() => {
    return localStorage.getItem('active_tab') || 'dashboard';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const setActiveTab = (tab: string) => {
    localStorage.setItem('active_tab', tab);
    setActiveTabState(tab);
  };

  const {
    fetchCategories,
    fetchIngredients,
    fetchProducts,
    fetchRecipes,
    fetchTables,
    fetchOrders,
  } = useRestaurant();

  // Uygulama ilk açıldığında tüm temel veriyi paralel olarak yükle
  useEffect(() => {
    Promise.all([
      fetchCategories(),
      fetchIngredients(),
      fetchProducts(),
      fetchRecipes(),
      fetchTables(),
      fetchOrders(),
    ]);
  }, [fetchCategories, fetchIngredients, fetchProducts, fetchRecipes, fetchTables, fetchOrders]);

  const renderContent = () => {
    switch (activeTabState) {
      case 'dashboard':          return <DashboardAnalytics onNavigate={setActiveTab} />;
      case 'pos':                return <PosTerminalView />;
      case 'kds':                return <KitchenDisplayView />;
      case 'tables':             return <TableManagement />;
      case 'categories':         return <CategoryManagement />;
      case 'ingredients':        return <IngredientManagement />;
      case 'suppliers':          return <SupplierManagement />;
      case 'order-suggestions':  return <OrderSuggestionsView />;
      case 'purchase-orders':    return <PurchaseOrderManagement />;
      case 'stock-counts':       return <StockCountManagement />;
      case 'stock-transactions': return <StockTransactionHistory />;
      case 'production-orders':  return <ProductionOrderManagement />;
      case 'products':           return <ProductManagement />;
      case 'recipes':            return <RecipeManagement />;
      default:                   return <DashboardAnalytics onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTabState}
        setActiveTab={setActiveTab}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        user={user}
      />
      <main className="main-content">
        {renderContent()}
      </main>
    </div>
  );
};

// ── Auth durumu yüklenirken gösterilecek ekran ────────────────────────────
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

// ── Korunan route: auth yoksa login'e yönlendir ──────────────────────────
const ProtectedRoute: React.FC<{ user: User | null; children: React.ReactNode }> = ({ user, children }) => {
  if (user === null) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

// ── Kök uygulama bileşeni ────────────────────────────────────────────────
const App: React.FC = () => {
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = yükleniyor

  useEffect(() => {
    // Sayfa yenilendiğinde localStorage'dan kullanıcıyı yükle
    getUser().then(setUser);

    // UserManager olayları: giriş/çıkış senkronizasyonu
    const handleUserLoaded = (u: User) => setUser(u);
    const handleUserUnloaded = () => setUser(null);
    const handleUserSignedOut = () => setUser(null);

    userManager.events.addUserLoaded(handleUserLoaded);
    userManager.events.addUserUnloaded(handleUserUnloaded);
    userManager.events.addUserSignedOut(handleUserSignedOut);

    return () => {
      userManager.events.removeUserLoaded(handleUserLoaded);
      userManager.events.removeUserUnloaded(handleUserUnloaded);
      userManager.events.removeUserSignedOut(handleUserSignedOut);
    };
  }, []);

  // Auth durumu henüz belirlenmedi
  if (user === undefined) return <LoadingScreen />;

  return (
    <AbpProvider>
      <BrowserRouter>
        <Routes>
          {/* Auth callback: ABP'den dönen authorization code'u işle */}
          <Route path="/auth/callback" element={<AuthCallback />} />

          {/* Giriş sayfası */}
          <Route
            path="/login"
            element={user ? <Navigate to="/" replace /> : <LoginPage />}
          />

          {/* Korunan ana uygulama */}
          <Route
            path="/*"
            element={
              <ProtectedRoute user={user}>
                <RestaurantProvider>
                  <Dashboard user={user!} />
                </RestaurantProvider>
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AbpProvider>
  );
};

export default App;
