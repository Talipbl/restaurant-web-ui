import React, { useState, useEffect } from 'react';
import {
  ChefHat,
  LogIn,
  Building2,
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
import { getTenantFromSubdomain, loginWithCredentials, loginAsDemo } from '../auth/authService';
import { useLocalization } from '../context/AbpContext';
import LanguageSelector from './common/LanguageSelector';

const LoginPage: React.FC = () => {
  const { l } = useLocalization();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  
  // URL Subdomain'den otomatik algılanan tenant
  const [detectedTenant, setDetectedTenant] = useState<string | null>(null);
  const [manualTenant, setManualTenant] = useState<string>('');
  const [isEditingTenant, setIsEditingTenant] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  useEffect(() => {
    // Sayfa yüklendiğinde subdomain'den tenant'ı oku
    const tenantFromUrl = getTenantFromSubdomain();
    setDetectedTenant(tenantFromUrl);
    if (tenantFromUrl) {
      setManualTenant(tenantFromUrl);
    } else {
      const savedTenant = localStorage.getItem('__tenant') || '';
      setManualTenant(savedTenant);
    }
  }, []);

  const activeTenantName = isEditingTenant ? manualTenant.trim() : (detectedTenant || manualTenant.trim() || null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setDemoNotice(null);

    if (!username.trim()) {
      setErrorMessage(l('PleaseEnterUsername', 'Lütfen kullanıcı adınızı veya e-posta adresinizi girin.', 'Shared'));
      return;
    }

    if (!password) {
      setErrorMessage(l('PleaseEnterPassword', 'Lütfen şifrenizi girin.', 'Shared'));
      return;
    }

    setIsLoading(true);

    try {
      await loginWithCredentials({
        username: username.trim(),
        password,
        tenant: activeTenantName || undefined,
        rememberMe,
      });
      // Başarılı girişte ana sayfaya yönlendir
      window.location.href = '/';
    } catch (err: any) {
      console.error('Login hatası:', err);
      setErrorMessage(err.message || l('UnexpectedErrorOccurred', 'Giriş yapılamadı. Bilgilerinizi kontrol edin.', 'Shared'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemo = async (role: 'admin' | 'chef') => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await loginAsDemo(role, activeTenantName || undefined);
      setDemoNotice(l('DemoStarted', 'Demo oturumu başlatıldı! Yönlendiriliyorsunuz...', 'Shared'));
      setTimeout(() => {
        window.location.href = '/';
      }, 400);
    } catch {
      setErrorMessage(l('DemoError', 'Demo girişi yapılırken bir hata oluştu.', 'Shared'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      {/* Arka plan dekoratif ambient ışıkları */}
      <div className="login-ambient-glow primary-glow" />
      <div className="login-ambient-glow secondary-glow" />

      <div className="login-container">
        {/* Sol Panel: Marka Tanıtım Kartı */}
        <div className="login-branding-panel">
          <div className="branding-content">
            <div className="brand-logo-box">
              <ChefHat size={44} color="#10b981" className="brand-icon-animate" />
            </div>

            <div className="brand-tag">
              <Sparkles size={14} color="#10b981" />
              <span>Restoran ERP 2.0</span>
            </div>

            <h1 className="brand-title">GustoERP</h1>
            <p className="brand-subtitle">
              {l('BrandSubtitle', 'Yeni Nesil Akıllı Restoran, Stok & Reçete Yönetim Ekosistemi', 'Shared')}
            </p>

            <ul className="brand-features">
              <li>
                <div className="feature-icon"><Check size={14} color="#10b981" /></div>
                <span>{l('Feature1', 'Anlık Stok ve Reçete Maliyet Analizi', 'Shared')}</span>
              </li>
              <li>
                <div className="feature-icon"><Check size={14} color="#10b981" /></div>
                <span>{l('Feature2', 'Çoklu Şube ve Subdomain Kiracı Mimarisi', 'Shared')}</span>
              </li>
              <li>
                <div className="feature-icon"><Check size={14} color="#10b981" /></div>
                <span>{l('Feature3', 'Yüksek Güvenlikli OAuth2 / OpenID Authentication', 'Shared')}</span>
              </li>
            </ul>
          </div>

          <div className="branding-footer">
            <ShieldCheck size={16} color="#71717a" />
            <span>256-bit SSL Uçtan Uca Şifreli Oturum</span>
          </div>
        </div>

        {/* Sağ Panel: Giriş Formu Kartı */}
        <div className="login-card glass-card">
          <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', marginBottom: '1rem' }}>
            <LanguageSelector />
          </div>

          <div className="login-header">
            <h2>Giriş Yapın</h2>
            <p>Hesap bilgilerinizi girerek yönetim paneline erişin.</p>
          </div>

          {/* Subdomain / Tenant Bilgi Rozeti */}
          <div className="tenant-badge-card">
            <div className="tenant-badge-header">
              {detectedTenant ? (
                <div className="tenant-info">
                  <Globe size={16} color="#10b981" />
                  <div>
                    <span className="tenant-label">Subdomain Kiracısı:</span>
                    <strong className="tenant-value">{detectedTenant}</strong>
                  </div>
                </div>
              ) : (
                <div className="tenant-info">
                  <Building2 size={16} color="#a1a1aa" />
                  <div>
                    <span className="tenant-label">Kiracı Konumu:</span>
                    <strong className="tenant-value">{activeTenantName || 'Host (Ana Sunucu)'}</strong>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="tenant-toggle-btn"
                onClick={() => setIsEditingTenant(!isEditingTenant)}
              >
                {isEditingTenant ? 'Vazgeç' : 'Değiştir'}
              </button>
            </div>

            {isEditingTenant && (
              <div className="tenant-edit-box">
                <label style={{ fontSize: '0.75rem', color: '#a1a1aa', display: 'block', marginBottom: '0.35rem' }}>
                  Özel Kiracı / Şube Adı Girin:
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Örn: talip, kadikoy-sube vb."
                  value={manualTenant}
                  onChange={(e) => setManualTenant(e.target.value)}
                  style={{ fontSize: '0.85rem', padding: '0.45rem 0.75rem' }}
                />
              </div>
            )}
          </div>

          {/* Hata Mesajı Alert */}
          {errorMessage && (
            <div className="login-alert error-alert" id="login-error-alert">
              <AlertCircle size={18} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Demo Bilgilendirme Alert */}
          {demoNotice && (
            <div className="login-alert info-alert">
              <Sparkles size={18} color="#10b981" />
              <span>{demoNotice}</span>
            </div>
          )}

          {/* Giriş Formu */}
          <form onSubmit={handleSubmit} className="custom-login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="login-username">
                Kullanıcı Adı veya E-posta
              </label>
              <div className="input-with-icon">
                <UserIcon size={18} className="input-icon" />
                <input
                  id="login-username"
                  type="text"
                  className="form-input"
                  placeholder="admin veya talip@gustoerp.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isLoading}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Şifre
              </label>
              <div className="input-with-icon">
                <Lock size={18} className="input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="form-extra-row">
              <label className="remember-checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Beni Hatırla</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary login-submit-btn"
              disabled={isLoading}
              id="login-submit-button"
            >
              {isLoading ? (
                <>
                  <div className="button-spinner" />
                  <span>Giriş Yapılıyor...</span>
                </>
              ) : (
                <>
                  <LogIn size={20} />
                  <span>Giriş Yap</span>
                </>
              )}
            </button>
          </form>

          {/* Hızlı Demo Giriş Kısayolları */}
          <div className="demo-shortcuts-section">
            <div className="divider-line">
              <span>veya Hızlı Demo İle Deneyin</span>
            </div>

            <div className="demo-buttons-grid">
              <button
                type="button"
                className="btn-demo-card"
                onClick={() => handleQuickDemo('admin')}
                disabled={isLoading}
              >
                <div className="demo-role-icon admin-icon">👑</div>
                <div className="demo-role-info">
                  <strong>Yönetici Demo</strong>
                  <span>Tam yetkili sistem girişi</span>
                </div>
              </button>

              <button
                type="button"
                className="btn-demo-card"
                onClick={() => handleQuickDemo('chef')}
                disabled={isLoading}
              >
                <div className="demo-role-icon chef-icon">👨‍🍳</div>
                <div className="demo-role-info">
                  <strong>Mutfak Şefi Demo</strong>
                  <span>Reçete ve Stok Yetkisi</span>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
