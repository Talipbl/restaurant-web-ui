import React, { useState, useEffect, useRef } from 'react';
import { Store, ChevronDown, Check } from 'lucide-react';
import { organizationUnitService, type OrganizationUnitLookupDto, type OrganizationUnitContextDto } from '../../api/services';
import { useLocalization } from '../../context/AbpContext';

interface OrganizationUnitSelectorProps {
  variant?: 'navbar' | 'sidebar';
}

export const OrganizationUnitSelector: React.FC<OrganizationUnitSelectorProps> = ({ variant = 'navbar' }) => {
  const { l } = useLocalization();

  const [contextData, setContextData] = useState<OrganizationUnitContextDto | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadOuContext = async () => {
    try {
      const data = await organizationUnitService.getContext();
      setContextData(data);
    } catch (e) {
      console.warn('OU Context yüklenemedi, varsayılan görünüm kullanılacak:', e);
    }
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
    localStorage.setItem('__ou_id', ou.id);
    setIsOpen(false);

    try {
      await organizationUnitService.setCurrentOrganizationUnit(ou.id);
    } catch (err) {
      console.warn('OU Değiştirme uyarısı:', err);
    }

    // Mevcut rota korunarak sayfayı yeniden yükle
    window.location.reload();
  };

  const accessibleOus = contextData?.accessibleOrganizationUnits || [
    { id: '1', displayName: 'Nişantaşı Merkez' },
    { id: '2', displayName: 'Kadıköy Şubesi' },
    { id: '3', displayName: 'Beşiktaş Şubesi' },
  ];
  const storedOuId = localStorage.getItem('__ou_id');
  const activeOu = accessibleOus.find(o => o.id === contextData?.currentOrganizationUnitId || o.id === storedOuId) || accessibleOus[0];
  const currentOuName = activeOu?.displayName || contextData?.currentOrganizationUnitDisplayName || 'Nişantaşı Merkez';

  const isSidebar = variant === 'sidebar';

  return (
    <div ref={dropdownRef} style={{ position: 'relative', display: isSidebar ? 'block' : 'inline-block', width: isSidebar ? '100%' : 'auto' }}>
      {/* Branch Selector Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={
          isSidebar
            ? {
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.55rem 0.75rem',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#E2E8F0',
                fontSize: '0.825rem',
                fontWeight: 600,
                margin: '0.5rem 0',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }
            : {
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.85rem',
                background: '#F1F5F9',
                border: '1px solid #CBD5E1',
                borderRadius: '10px',
                color: '#0F172A',
                fontSize: '0.825rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Store size={15} color="#FFB800" />
          <span>{currentOuName}</span>
        </div>
        <ChevronDown size={14} style={{ color: isSidebar ? '#94A3B8' : '#64748B', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          style={
            isSidebar
              ? {
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  right: 0,
                  zIndex: 1000,
                  background: '#043247',
                  border: '1px solid #084865',
                  borderRadius: '10px',
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.4)',
                  padding: '6px',
                }
              : {
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  zIndex: 1000,
                  minWidth: '220px',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
                  padding: '6px',
                }
          }
        >
          <div style={{ padding: '0.4rem 0.6rem', fontSize: '0.725rem', fontWeight: 700, color: isSidebar ? '#94A3B8' : '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {l('OrganizationUnitTitle', 'Organizasyon Birimleri / Şubeler', 'Shared')}
          </div>

          {accessibleOus.map((ou) => {
            const isSelected = ou.id === activeOu.id;
            return (
              <button
                key={ou.id}
                type="button"
                onClick={() => handleSelectOu(ou as OrganizationUnitLookupDto)}
                style={
                  isSidebar
                    ? {
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.55rem 0.75rem',
                        background: isSelected ? 'rgba(255, 184, 0, 0.15)' : 'transparent',
                        color: isSelected ? '#FFB800' : '#E2E8F0',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '0.825rem',
                        fontWeight: isSelected ? 700 : 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease',
                        marginBottom: '2px',
                      }
                    : {
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.5rem 0.75rem',
                        background: isSelected ? '#E0F2FE' : 'transparent',
                        color: isSelected ? '#0369A1' : '#334155',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '0.85rem',
                        fontWeight: isSelected ? 700 : 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease',
                        marginBottom: '2px',
                      }
                }
                onMouseEnter={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.background = isSidebar ? 'rgba(255, 255, 255, 0.08)' : '#F8FAFC';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.background = 'transparent';
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Store size={14} style={{ color: isSelected ? '#FFB800' : (isSidebar ? '#94A3B8' : '#64748B') }} />
                  <span>{ou.displayName}</span>
                </div>
                {isSelected && <Check size={14} color="#FFB800" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OrganizationUnitSelector;
