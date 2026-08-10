import React, { useState, useEffect } from 'react';
import {
  ChefHat,
  LogIn,
  Globe,
  User as UserIcon,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  Check
} from 'lucide-react';
import { getTenantFromSubdomain, loginWithCredentials, loginAsDemo } from '../../auth/authService';
import { useLocalization } from '../../context/AbpContext';
import LanguageSelector from '../../components/common/LanguageSelector';

export const LoginView: React.FC = () => {
  const { l } = useLocalization();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [detectedTenant, setDetectedTenant] = useState<string | null>(null);
  const [manualTenant, setManualTenant] = useState<string>('');
  const [isEditingTenant, setIsEditingTenant] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  useEffect(() => {
    const tenantFromUrl = getTenantFromSubdomain();
    setDetectedTenant(tenantFromUrl);
    if (tenantFromUrl) {
      setManualTenant(tenantFromUrl);
    } else {
      const savedTenant = localStorage.getItem('__tenant') || 'talip';
      setManualTenant(savedTenant);
    }
  }, []);

  const activeTenantName = isEditingTenant ? manualTenant.trim() : (detectedTenant || manualTenant.trim() || 'talip');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setDemoNotice(null);

    if (!username.trim()) {
      setErrorMessage(l('PleaseEnterUsername', 'Lütfen kullanıcı adınızı veya e-posta adresinizi girin.'));
      return;
    }

    if (!password) {
      setErrorMessage(l('PleaseEnterPassword', 'Lütfen şifrenizi girin.'));
      return;
    }

    setIsLoading(true);
    try {
      if (activeTenantName) {
        localStorage.setItem('__tenant', activeTenantName);
      } else {
        localStorage.removeItem('__tenant');
      }

      await loginWithCredentials({ username: username.trim(), password, tenant: activeTenantName || undefined });
      window.location.href = '/';
    } catch (err: any) {
      setErrorMessage(err?.message || l('InvalidCredentials', 'Kullanıcı adı veya şifre hatalı. Lütfen bilgilerinizi kontrol edin.', 'Shared'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = async (role: 'admin' | 'chef' = 'admin') => {
    setIsLoading(true);
    try {
      await loginAsDemo(role);
      window.location.href = '/';
    } catch {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-ambient-glow primary-glow" />
      <div className="login-ambient-glow secondary-glow" />

      <div className="login-container">

        {/* ── Sol Panel: Branding (Mint & White Gradient) ────────────────────── */}
        <div className="login-branding-panel">
          <div>
            <div className="brand-logo-box">
              <ChefHat size={40} color="#10b981" />
            </div>

            <div className="brand-tag">
              <Sparkles size={14} />
              <span>Restoran ERP 2.0</span>
            </div>

            <h1 className="brand-title">GustoERP</h1>
            <p className="brand-subtitle">
              Yeni Nesil Akıllı Restoran, Stok & Reçete Yönetim Ekosistemi
            </p>

            <ul className="brand-features">
              <li>
                <div className="feature-icon">
                  <Check size={14} color="#059669" />
                </div>
                <span>Anlık Stok ve Reçete Maliyet Analizi</span>
              </li>
              <li>
                <div className="feature-icon">
                  <Check size={14} color="#059669" />
                </div>
                <span>Çoklu Şube ve Subdomain Kiracı Mimarisi</span>
              </li>
              <li>
                <div className="feature-icon">
                  <Check size={14} color="#059669" />
                </div>
                <span>Yüksek Güvenlikli OAuth2 / OpenID Authentication</span>
              </li>
            </ul>
          </div>

          <div className="branding-footer">
            <ShieldCheck size={18} color="#64748b" />
            <span>256-bit SSL Uçtan Uca Şifreli Oturum</span>
          </div>
        </div>

        {/* ── Sağ Panel: Form (White Panel) ─────────────────────────────────── */}
        <div className="login-card">

          {/* Top Header: Language Selector */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <LanguageSelector />
          </div>

          <div className="login-header">
            <h2>Giriş Yapın</h2>
            <p>Hesap bilgilerinizi girerek yönetim paneline erişin.</p>
          </div>

          {/* Subdomain Kiracısı Kartı */}
          <div className="tenant-badge-card">
            <div className="tenant-badge-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Globe size={18} color="#10b981" />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Subdomain Kiracısı:</div>
                  {isEditingTenant ? (
                    <input
                      type="text"
                      className="form-input"
                      value={manualTenant}
                      onChange={(e) => setManualTenant(e.target.value)}
                      style={{ padding: '0.2rem 0.5rem', fontSize: '0.85rem', width: '130px', height: '28px' }}
                      autoFocus
                    />
                  ) : (
                    <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#059669' }}>
                      {activeTenantName}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingTenant(!isEditingTenant)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#0f172a',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                {isEditingTenant ? 'Kaydet' : 'Değiştir'}
              </button>
            </div>
          </div>

          {/* Error & Demo Notices */}
          {errorMessage && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <AlertCircle size={18} />
              <span>{errorMessage}</span>
            </div>
          )}

          {demoNotice && (
            <div style={{
              background: '#fffbeb',
              border: '1px solid #fef3c7',
              color: '#d97706',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <Sparkles size={18} />
              <span>{demoNotice}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ color: '#0f172a', fontWeight: 600, fontSize: '0.875rem' }}>
                Kullanıcı Adı veya E-posta
              </label>
              <div style={{ position: 'relative' }}>
                <UserIcon size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="form-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin veya talip@gustoerp.com"
                  disabled={isLoading}
                  style={{ paddingLeft: '2.6rem', height: '46px', fontSize: '0.9rem' }}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ color: '#0f172a', fontWeight: 600, fontSize: '0.875rem' }}>
                Şifre
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={isLoading}
                  style={{ paddingLeft: '2.6rem', paddingRight: '2.6rem', height: '46px', fontSize: '0.9rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer'
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem', color: '#334155', fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#10b981' }}
                />
                Beni Hatırla
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading}
              style={{
                width: '100%',
                height: '48px',
                justifyContent: 'center',
                fontSize: '1rem',
                fontWeight: 700,
                background: '#10b981',
                borderRadius: '12px',
                border: 'none',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
              }}
            >
              {isLoading ? (
                <span>Giriş Yapılıyor...</span>
              ) : (
                <>
                  <LogIn size={20} />
                  <span>Giriş Yap</span>
                </>
              )}
            </button>
          </form>

          {/* Demo Login Cards */}
          <div style={{ marginTop: '1.75rem', paddingTop: '1.25rem', borderTop: '1px solid #e2e8f0' }}>
            <div style={{ textAlign: 'center', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '1rem', fontWeight: 500 }}>
              veya Hızlı Demo İle Deneyin
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                className="btn btn-secondary"
                style={{
                  padding: '0.75rem',
                  height: 'auto',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'left',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.85rem', color: '#0f172a' }}>
                  <span>👑</span>
                  <span>Yönetici Demo</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Tam yetkili sistem girişi
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('chef')}
                className="btn btn-secondary"
                style={{
                  padding: '0.75rem',
                  height: 'auto',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'left',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.85rem', color: '#0f172a' }}>
                  <span>👨‍🍳</span>
                  <span>Mutfak Şefi Demo</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Reçete ve Stok Yetkisi
                </div>
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default LoginView;
