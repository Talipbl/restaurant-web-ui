import React, { useState, useEffect } from 'react';
import {
  ChefHat,
  LogIn,
  ArrowRight,
  Globe,
  ShieldCheck
} from 'lucide-react';
import { getTenantFromSubdomain, loginRedirect } from '../../auth/authService';
import LanguageSelector from '../../components/common/LanguageSelector';
import { useLocalization } from '../../context/AbpContext';
import './LoginView.css';

export const LoginView: React.FC = () => {
  const { l } = useLocalization();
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

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsLoading(true);
    try {
      await loginRedirect(activeTenantName || undefined);
    } catch (err) {
      console.error(l('LoginRedirectError', 'Kimlik sunucusuna yönlendirme hatası:'), err);
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page-root">
      {/* ── Top Bar: Language Selector ── */}
      <div className="login-top-bar">
        <LanguageSelector />
      </div>

      <div className="login-content-container">
        {/* ── Header Group: Logo & Welcome Title ── */}
        <div className="login-header-group">
          <div className="login-logo-badge">
            <div className="logo-icon-box">
              <ChefHat size={26} color="#ffffff" />
            </div>
            <div className="logo-text-brand">
              Gusto<span>ERP</span>
            </div>
          </div>

          <h1 className="login-welcome-title">{l('WelcomeTitle', 'Hoş Geldiniz')}</h1>
          <p className="login-welcome-subtitle">
            {l('WelcomeSubtitle', 'Restoran operasyonlarınızı tek bir noktadan yönetin.')}
          </p>
        </div>

        {/* ── Main Login Card ── */}
        <div className="login-card-container">
          <div className="login-card-header">
            <h2 className="login-card-title">{l('SystemLogin', 'Sistem Girişi')}</h2>
            <p className="login-card-desc">
              {l('SignSecurelyThroughAbp', 'ABP OpenID Connect (PKCE) sunucusu üzerinden güvenli giriş yapın.')}
            </p>
          </div>

          {/* ── Kiracı (Tenant) Selector ── */}
          <div className="tenant-bar" style={{ marginBottom: '1.5rem' }}>
            <div className="tenant-info">
              <Globe size={16} color="#0284c7" />
              <span>{l('Tenant', 'Kiracı')}:</span>
              {isEditingTenant ? (
                <input
                  type="text"
                  value={manualTenant}
                  onChange={(e) => setManualTenant(e.target.value)}
                  placeholder={l('Host', 'Host')}
                  style={{
                    padding: '0.15rem 0.4rem',
                    fontSize: '0.8rem',
                    borderRadius: '4px',
                    border: '1px solid #cbd5e1',
                    width: '120px'
                  }}
                  autoFocus
                />
              ) : (
                <span className="tenant-name-tag">
                  {activeTenantName || l('HostTenant', 'Host (Ana Sunucu)')}
                </span>
              )}
            </div>
            <button
              type="button"
              className="tenant-toggle-btn"
              onClick={() => setIsEditingTenant(!isEditingTenant)}
            >
              {isEditingTenant ? l('Save', 'Kaydet') : l('ChangeTenant', 'Değiştir')}
            </button>
          </div>

          {/* ── Primary PKCE Login Button ── */}
          <form onSubmit={handleLogin}>
            <button
              type="submit"
              className="login-submit-btn"
              disabled={isLoading}
              style={{
                height: '52px',
                fontSize: '1rem',
                gap: '0.75rem'
              }}
            >
              {isLoading ? (
                <span>{l('RedirectingAbpIdentitySer', 'ABP Kimlik Sunucusuna Yönlendiriliyor...')}</span>
              ) : (
                <>
                  <LogIn size={20} />
                  <span>{l('Login', 'Giriş Yap')}</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            marginTop: '1.25rem',
            fontSize: '0.775rem',
            color: '#64748b'
          }}>
            <ShieldCheck size={16} color="#0284c7" />
            <span>{l('SecureSession', '256-bit OAuth2 / PKCE Güvenli Oturum')}</span>
          </div>

          {/* ── Help Divider ── */}
          <div className="login-divider-container">
            <div className="login-divider-line" />
            <span className="login-divider-text">{l('NeedHelp', 'YARDIM GEREKLİ Mİ?')}</span>
            <div className="login-divider-line" />
          </div>

          <div className="login-help-links">
            <button
              type="button"
              className="help-link"
              onClick={() => alert(l('SystemStatusMessage', 'Tüm sistemler aktif ve sorunsuz çalışıyor.'))}
            >
              <span className="status-dot" />
              <span>{l('SystemStatus', 'Sistem Durumu')}</span>
            </button>
            <button
              type="button"
              className="help-link"
              onClick={() => alert(l('SupportLineMessage', 'Destek Hattı: support@gustoerp.com'))}
            >
              {l('SupportLine', 'Destek Hattı')}
            </button>
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <footer className="login-footer-group">
        <p className="copyright-text">
          {l('Copyright', '© 2026 GustoERP Pro. Tüm hakları saklıdır.')}
        </p>
        <div className="footer-nav-links">
          <button
            type="button"
            className="footer-nav-link"
            onClick={() => alert(l('PrivacyPolicyMessage', 'Gizlilik Politikası belgesi.'))}
          >
            {l('PrivacyPolicy', 'Gizlilik Politikası')}
          </button>
          <button
            type="button"
            className="footer-nav-link"
            onClick={() => alert(l('TermsOfUseMessage', 'Kullanım Şartları belgesi.'))}
          >
            {l('TermsOfUse', 'Kullanım Şartları')}
          </button>
        </div>
      </footer>
    </div>
  );
};

export default LoginView;
