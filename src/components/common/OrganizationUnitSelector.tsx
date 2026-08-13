import React, { useState, useRef, useEffect } from 'react';
import { Store, ChevronDown, Check, AlertCircle, XCircle } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import type { OrganizationUnitLookupDto } from '../../api/services/shared/organizationUnitService';

interface OrganizationUnitSelectorProps {
  variant?: 'navbar' | 'sidebar';
}

export const OrganizationUnitSelector: React.FC<OrganizationUnitSelectorProps> = ({
  variant = 'navbar',
}) => {
  const { l } = useLocalization();
  const {
    currentOu,
    accessibleOus,
    isBranchSelected,
    selectBranch,
    clearBranch,
  } = useRestaurant();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = async (ou: OrganizationUnitLookupDto) => {
    setIsOpen(false);
    await selectBranch(ou.id);
  };

  const handleClear = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(false);
    await clearBranch();
  };

  const isSidebar = variant === 'sidebar';
  const displayName = isBranchSelected
    ? currentOu?.displayName || l('SelectedBranch', 'Seçili Şube')
    : l('SelectBranchWarning', '⚠️ Şube Seçin');

  return (
    <div
      ref={dropdownRef}
      style={{
        position: 'relative',
        display: isSidebar ? 'block' : 'inline-block',
        width: isSidebar ? '100%' : 'auto',
      }}
    >
      {/* Branch Selector Main Button */}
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
                background: !isBranchSelected
                  ? 'rgba(245, 158, 11, 0.25)'
                  : 'rgba(255, 255, 255, 0.08)',
                border: !isBranchSelected
                  ? '1px solid #F59E0B'
                  : '1px solid rgba(255, 255, 255, 0.14)',
                color: !isBranchSelected ? '#FBBF24' : '#E2E8F0',
                fontSize: '0.825rem',
                fontWeight: 700,
                margin: '0.5rem 0',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }
            : {
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.85rem',
                background: !isBranchSelected ? '#FEF3C7' : '#F1F5F9',
                border: !isBranchSelected ? '2px solid #F59E0B' : '1px solid #CBD5E1',
                borderRadius: '10px',
                color: !isBranchSelected ? '#92400E' : '#0F172A',
                fontSize: '0.825rem',
                fontWeight: !isBranchSelected ? 800 : 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: !isBranchSelected ? '0 0 10px rgba(245, 158, 11, 0.3)' : 'none',
              }
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {!isBranchSelected ? (
            <AlertCircle size={16} className="text-amber-600 animate-bounce" />
          ) : (
            <Store size={15} color="#FFB800" />
          )}
          <span>{displayName}</span>
        </div>
        <ChevronDown
          size={14}
          style={{
            color: isSidebar ? '#94A3B8' : '#64748B',
            transform: isOpen ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.2s',
          }}
        />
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
                  minWidth: '240px',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
                  padding: '6px',
                }
          }
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.4rem 0.6rem',
              fontSize: '0.725rem',
              fontWeight: 700,
              color: isSidebar ? '#94A3B8' : '#64748B',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            <span>{l('OrganizationUnitTitle', 'Aktif Şubeler', 'Shared')}</span>
            {isBranchSelected && (
              <button
                type="button"
                onClick={handleClear}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#EF4444',
                  cursor: 'pointer',
                  fontSize: '0.7rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                }}
                title="Şube Seçimini Temizle"
              >
                <XCircle size={12} />
                <span>Temizle</span>
              </button>
            )}
          </div>

          {accessibleOus.length === 0 ? (
            <div style={{ padding: '0.75rem', fontSize: '0.8rem', color: '#94A3B8', textAlign: 'center' }}>
              Erişilebilir şube bulunamadı.
            </div>
          ) : (
            accessibleOus.map((ou) => {
              const isSelected = isBranchSelected && ou.id === currentOu?.id;
              return (
                <button
                  key={ou.id}
                  type="button"
                  onClick={() => handleSelect(ou)}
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
                      e.currentTarget.style.background = isSidebar
                        ? 'rgba(255, 255, 255, 0.08)'
                        : '#F8FAFC';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = 'transparent';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Store
                      size={14}
                      style={{
                        color: isSelected ? '#FFB800' : isSidebar ? '#94A3B8' : '#64748B',
                      }}
                    />
                    <span>{ou.displayName}</span>
                  </div>
                  {isSelected && <Check size={14} color="#FFB800" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default OrganizationUnitSelector;
