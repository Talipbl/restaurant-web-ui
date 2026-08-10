import React, { useState, useEffect } from 'react';
import {
  ChefHat,
  LogIn,
  Globe,
  Sparkles,
  ShieldCheck,
  Check
} from 'lucide-react';
import { getTenantFromSubdomain, loginRedirect } from '../../auth/authService';
import LanguageSelector from '../../components/common/LanguageSelector';

export const LoginView: React.FC = () => {
  const [detectedTenant, setDetectedTenant] = useState<string | null>(null);
  const [manualTenant, setManualTenant] = useState<string>('');
  const [isEditingTenant, setIsEditingTenant] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const tenantFromUrl = getTenantFromSubdomain();
    setDetectedTenant(tenantFromUrl);
    if (tenantFromUrl) {
      setManualTenant(tenantFromUrl);
    } else {
      const savedTenant = localStorage.getItem('__tenant') || '';
      setManualTenant(savedTenant);
    }
  }, []);

  const activeTenantName = isEditingTenant ? manualTenant.trim() : (detectedTenant || manualTenant.trim());

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await loginRedirect(activeTenantName || undefined);
    } catch (err) {
      console.error('OIDC Login hatası:', err);
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-ambient-glow primary-glow" />
      <div className="login-ambient-glow secondary-glow" />

      <div className="login-container">

        {/* ── Sol Panel: Branding ────────────────────────────────────────── */}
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
                <span>Yüksek Güvenlikli OAuth2 / PKCE Authorization Code</span>
              </li>
            </ul>
          </div>

          <div className="branding-footer">
            <ShieldCheck size={18} color="#64748b" />
            <span>256-bit SSL Uçtan Uca Şifreli Oturum</span>
          </div>
        </div>

        {/* ── Sağ Panel: OIDC Auth Panel ─────────────────────────────────── */}
        <div className="login-card">

          {/* Top Header: Language Selector */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
            <LanguageSelector />
          </div>

          <div className="login-header" style={{ marginBottom: '1.5rem' }}>
            <h2>Sistem Girişi</h2>
            <p>ABP OpenID Connect sunucusu üzerinden güvenli giriş yapın.</p>
          </div>

          {/* Subdomain Kiracısı Kartı */}
          <div className="tenant-badge-card" style={{ marginBottom: '2rem' }}>
            <div className="tenant-badge-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Globe size={18} color="#10b981" />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Kiracı (Tenant):</div>
                  {isEditingTenant ? (
                    <input
                      type="text"
                      className="form-input"
                      value={manualTenant}
                      onChange={(e) => setManualTenant(e.target.value)}
                      placeholder="Host (Ana Sunucu)"
                      style={{ padding: '0.2rem 0.5rem', fontSize: '0.85rem', width: '150px', height: '28px' }}
                      autoFocus
                    />
                  ) : (
                    <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#059669' }}>
                      {activeTenantName || 'Host (Ana Sunucu)'}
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
                {isEditingTenant ? 'Tamam' : 'Değiştir'}
              </button>
            </div>
          </div>

          {/* OIDC PKCE Login Form */}
          <form onSubmit={handleLogin}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading}
              style={{
                width: '100%',
                height: '52px',
                justifyContent: 'center',
                fontSize: '1rem',
                fontWeight: 700,
                background: '#10b981',
                borderRadius: '12px',
                border: 'none',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                cursor: 'pointer'
              }}
            >
              {isLoading ? (
                <span>Yönlendiriliyor...</span>
              ) : (
                <>
                  <LogIn size={20} />
                  <span>ABP Kimlik Sunucusu ile Giriş Yap</span>
                </>
              )}
            </button>
          </form>

        </div>
      </div>
    </div>
  );
};

export default LoginView;
