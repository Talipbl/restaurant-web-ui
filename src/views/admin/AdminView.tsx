import React from 'react';
import { Shield, ExternalLink, Users, KeyRound, Building, FileText, Code } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export const AdminView: React.FC = () => {
  const { l } = useLocalization();
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'https://localhost:44361';
  const swaggerUrl = `${apiBaseUrl}/swagger`;

  const adminLinks = [
    { title: 'Kullanıcı Yönetimi (ABP Users)', desc: 'Sistem kullanıcıları, hesap oluşturma ve şifre sıfırlama', icon: Users, url: `${swaggerUrl}/index.html` },
    { title: 'Rol ve İzin Yönetimi (ABP Roles)', desc: 'Rol tanımları, yetkilendirme matrisi ve izin kuralları', icon: KeyRound, url: `${swaggerUrl}/index.html` },
    { title: 'Tenant (Kiracı) Yönetimi', desc: 'Çok kiracılı (Multi-Tenancy) şube ve işletme hesapları', icon: Building, url: `${swaggerUrl}/index.html` },
    { title: 'Sistem Audit Logs', desc: 'Tüm kullanıcı işlem ve erişim kütükleri denetim kaydı', icon: FileText, url: `${swaggerUrl}/index.html` },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Shield color="#ef4444" size={28} />
            <span>Yönetici & Kimlik Portalı (ABP Identity)</span>
          </h1>
          <p className="page-description">ABP Framework Identity modülü kullanıcı, rol ve yetkilendirme servisi.</p>
        </div>

        <a href={swaggerUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <Code size={18} color="#10b981" />
          <span>Swagger API UI Aç</span>
          <ExternalLink size={14} />
        </a>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem', marginTop: '1rem' }}>
        {adminLinks.map((link, idx) => {
          const Icon = link.icon;
          return (
            <a
              key={idx}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card"
              style={{
                textDecoration: 'none',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'border-color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#10b981')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div style={{ padding: '0.75rem', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
                    <Icon size={24} />
                  </div>
                  <ExternalLink size={16} color="hsl(240 5% 45%)" />
                </div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem', color: '#0f172a' }}>{link.title}</h3>
                <p style={{ fontSize: '0.85rem', color: 'hsl(240 5% 45%)', margin: 0 }}>{link.desc}</p>
              </div>

              <div style={{ marginTop: '1.25rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', fontSize: '0.8rem', fontWeight: 600, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <span>Swagger Portalı Üzerinden Yönet</span>
                <ExternalLink size={12} />
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
};

export default AdminView;
