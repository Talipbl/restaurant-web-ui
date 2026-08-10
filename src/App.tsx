import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { User } from 'oidc-client-ts';
import { QueryClientProvider } from '@tanstack/react-query';
import queryClient from './api/queryClient';
import { getUser, userManager } from './auth/authService';
import AuthCallback from './auth/AuthCallback';
import Sidebar from './components/Sidebar';
import { AbpProvider } from './context/AbpContext';
import { RestaurantProvider } from './context/RestaurantContext';

// ── Application Views (Organized by Domain) ────────────────────────────────
import LoginView from './views/auth/LoginView';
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

import ErrorBoundary from './components/common/ErrorBoundary';

// ── Korunan alan (auth gerektiren) ────────────────────────────────────────
const Dashboard: React.FC<{ user: User }> = ({ user }) => {
  const [activeTabState, setActiveTabState] = useState<string>(() => {
    return localStorage.getItem('active_tab') || 'dashboard';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const setActiveTab = (tab: string) => {
    localStorage.setItem('active_tab', tab);
    setActiveTabState(tab);
  };

  const renderContent = () => {
    switch (activeTabState) {
      case 'dashboard':          return <DashboardView onNavigate={setActiveTab} />;
      case 'pos':                return <PosTerminalView />;
      case 'kds':                return <KitchenDisplayView />;
      case 'tables':             return <TableManagementView />;
      case 'categories':         return <CategoryManagementView />;
      case 'ingredients':        return <IngredientManagementView />;
      case 'suppliers':          return <SupplierManagementView />;
      case 'supplier-pricing':   return <SupplierIngredientPricingView />;
      case 'order-suggestions':  return <OrderSuggestionsView />;
      case 'purchase-orders':    return <PurchaseOrderView />;
      case 'stock-transfers':    return <StockTransferView />;
      case 'stock-counts':       return <StockCountView />;
      case 'stock-transactions': return <StockTransactionView />;
      case 'production-orders':  return <ProductionOrderView />;
      case 'products':           return <ProductManagementView />;
      case 'recipes':            return <RecipeManagementView />;
      case 'settings':           return <SettingsView />;
      case 'admin':              return <AdminView />;
      default:                   return <DashboardView onNavigate={setActiveTab} />;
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
        <ErrorBoundary key={activeTabState}>
          {renderContent()}
        </ErrorBoundary>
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
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    getUser().then(setUser);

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

  if (user === undefined) return <LoadingScreen />;

  return (
    <QueryClientProvider client={queryClient}>
      <AbpProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route
              path="/login"
              element={user ? <Navigate to="/" replace /> : <LoginView />}
            />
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
    </QueryClientProvider>
  );
};

export default App;
