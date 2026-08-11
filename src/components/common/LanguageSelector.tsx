import React, { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

const FLAG_EMOJIS: Record<string, string> = {
  tr: '🇹🇷',
  en: '🇬🇧',
  ru: '🇷🇺',
};

const LANGUAGES = [
  { cultureName: 'tr', displayName: 'Türkçe' },
  { cultureName: 'en', displayName: 'English' },
  { cultureName: 'ru', displayName: 'Русский' },
];

export const LanguageSelector: React.FC = () => {
  const { currentLanguage, changeLanguage } = useLocalization();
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

  const handleSelectLanguage = async (lang: string) => {
    await changeLanguage(lang);
    setIsOpen(false);
  };

  const currentLangInfo = LANGUAGES.find((l) => l.cultureName === currentLanguage) || {
    cultureName: currentLanguage,
    displayName: currentLanguage.toUpperCase(),
  };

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
          background: '#FFFFFF',
          border: '1px solid #CBD5E1',
          borderRadius: '8px',
          color: '#334155',
          fontSize: '0.85rem',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = '#F8FAFC')}
        onMouseLeave={(e) => (e.currentTarget.style.background = '#FFFFFF')}
      >
        <span style={{ fontSize: '1.1rem' }}>{FLAG_EMOJIS[currentLanguage] || <Globe size={16} />}</span>
        <span>{currentLangInfo.displayName}</span>
        <ChevronDown size={14} style={{ opacity: 0.7, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 1000,
            minWidth: '150px',
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '10px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
            padding: '4px',
          }}
        >
          {LANGUAGES.map((lang) => {
            const isSelected = lang.cultureName === currentLanguage;
            return (
              <button
                key={lang.cultureName}
                type="button"
                onClick={() => handleSelectLanguage(lang.cultureName)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.5rem 0.75rem',
                  background: isSelected ? '#E0F2FE' : 'transparent',
                  color: isSelected ? '#0284C7' : '#334155',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#F8FAFC';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.1rem' }}>{FLAG_EMOJIS[lang.cultureName] || '🌐'}</span>
                  <span>{lang.displayName}</span>
                </div>
                {isSelected && <Check size={14} color="#0284C7" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
