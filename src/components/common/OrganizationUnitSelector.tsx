import React, { useState, useEffect, useRef } from 'react';
import { Store, ChevronDown, Check, AlertTriangle } from 'lucide-react';
import organizationUnitService, { type OrganizationUnitLookupDto, type OrganizationUnitContextDto } from '../../api/services/organizationUnitService';
import { useLocalization } from '../../context/AbpContext';

export const OrganizationUnitSelector: React.FC = () => {
  const { l } = useLocalization();

  const [contextData, setContextData] = useState<OrganizationUnitContextDto | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadOuContext = async () => {
    const data = await organizationUnitService.getContext();
    setContextData(data);
  };

  useEffect(() => {
    loadOuContext();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectOu = async (ou: OrganizationUnitLookupDto) => {
    // 1. LocalStorage güncelle
    localStorage.setItem('__ou_id', ou.id);
    setIsOpen(false);

    // 2. Backend'e kaydet (set-current-ou)
    try {
      await organizationUnitService.setCurrentOrganizationUnit(ou.id);
    } catch (err) {
      console.warn('OU Değiştirme uyarısı:', err);
    }

    // 3. Sayfayı yeniden yükle
    window.location.reload();
  };

  if (!contextData) return null;

  const accessibleOus = contextData.accessibleOrganizationUnits || [];
  const storedOuId = localStorage.getItem('__ou_id');
  const activeOu = accessibleOus.find(o => o.id === contextData.currentOrganizationUnitId || o.id === storedOuId);
  const currentOuName = activeOu?.displayName || contextData.currentOrganizationUnitDisplayName || l('NotSelected', 'Şube Seçilmedi', 'Shared');

  if (accessibleOus.length === 0) {
    return (
      <span style={{ fontSize: '0.8rem', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.35rem' }} title="Erişilebilir organizasyon birimi bulunamadı">
        <AlertTriangle size={14} />
        <span>Erişim Yok</span>
      </span>
    );
  }

  return (
    <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.4rem 0.75rem',
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          borderRadius: '8px',
          color: '#10b981',
          fontSize: '0.85rem',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(16, 185, 129, 0.15)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(16, 185, 129, 0.08)')}
      >
        <Store size={16} />
        <span>{currentOuName}</span>
        <ChevronDown size={14} style={{ opacity: 0.7, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            zIndex: 1000,
            minWidth: '210px',
            background: '#18181b',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '10px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
            padding: '6px',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div style={{ padding: '0.4rem 0.6rem', fontSize: '0.75rem', fontWeight: 700, color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {l('OrganizationUnitTitle', 'Organizasyon Birimleri / Şubeler', 'Shared')}
          </div>

          {accessibleOus.map((ou) => {
            const isSelected = ou.id === contextData.currentOrganizationUnitId || ou.id === storedOuId;
            return (
              <button
                key={ou.id}
                type="button"
                onClick={() => handleSelectOu(ou)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.5rem 0.75rem',
                  background: isSelected ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
                  color: isSelected ? '#10b981' : '#d4d4d8',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease',
                  marginBottom: '2px'
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Store size={14} style={{ opacity: isSelected ? 1 : 0.6 }} />
                  <span>{ou.displayName}</span>
                </div>
                {isSelected && <Check size={14} color="#10b981" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OrganizationUnitSelector;
