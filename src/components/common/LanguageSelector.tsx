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
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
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
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs transition-colors cursor-pointer text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${
                  isSelected ? 'font-bold bg-slate-50 dark:bg-slate-800/60' : 'font-medium'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base leading-none">{FLAG_EMOJIS[lang.cultureName] || '🌐'}</span>
                  <span>{lang.displayName}</span>
                </div>
                {isSelected && <Check size={14} className="text-amber-500 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
