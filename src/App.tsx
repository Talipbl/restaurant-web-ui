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
import { RestaurantProvider, useRestaurant } from './context/RestaurantContext';
import { AbpProvider } from './context/AbpContext';
import PosTerminalView from './components/pos/PosTerminalView';

// ── Korunan alan (auth gerektiren) ────────────────────────────────────────
const Dashboard: React.FC<{ user: User }> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<string>('pos');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const {
    fetchCategories,
    fetchIngredients,
    fetchProducts,
    fetchRecipes,
  } = useRestaurant();

  // Uygulama ilk açıldığında tüm temel veriyi paralel olarak yükle
  useEffect(() => {
    Promise.all([
      fetchCategories(),
      fetchIngredients(),
      fetchProducts(),
      fetchRecipes(),
    ]);
  }, [fetchCategories, fetchIngredients, fetchProducts, fetchRecipes]);

  const renderContent = () => {
    switch (activeTab) {
      case 'pos':         return <PosTerminalView />;
      case 'categories':  return <CategoryManagement />;
      case 'ingredients': return <IngredientManagement />;
      case 'products':    return <ProductManagement />;
      case 'recipes':     return <RecipeManagement />;
      default:            return <PosTerminalView />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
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
