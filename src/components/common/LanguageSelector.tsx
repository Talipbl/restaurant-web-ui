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
        className="btn btn-outline"
        onClick={() => setIsOpen(!isOpen)}
        title={currentLangInfo.displayName}
        aria-label={currentLangInfo.displayName}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.4rem',
          padding: '0.4rem 0.6rem',
          borderRadius: '8px',
          height: '36px',
          minWidth: '36px',
          fontSize: '0.85rem',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
      >
        <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>{FLAG_EMOJIS[currentLanguage] || <Globe size={16} />}</span>
        <span className="hidden md:inline">{currentLangInfo.displayName}</span>
        <ChevronDown
          size={14}
          className="hidden md:inline-block"
          style={{ opacity: 0.7, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
        />
      </button>

      {isOpen && (
        <div
          className="card"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 1000,
            minWidth: '150px',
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
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease',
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
