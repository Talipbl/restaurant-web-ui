import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/AbpContext';

export interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { themeMode, cycleThemeMode, effectiveTheme } = useTheme();
  const { l } = useLocalization();

  const getLabel = () => {
    if (themeMode === 'auto') {
      return `${l('ThemeAuto', 'Otomatik (Güneş Batımı)')} [${effectiveTheme === 'dark' ? l('ThemeDark', 'Koyu') : l('ThemeLight', 'Açık')}]`;
    }
    if (themeMode === 'dark') return l('ThemeDark', 'Koyu Mod');
    return l('ThemeLight', 'Açık Mod');
  };

  return (
    <button
      type="button"
      className={`btn btn-outline btn-icon flex items-center justify-center transition-all ${className}`}
      onClick={cycleThemeMode}
      style={{ borderRadius: '8px', width: '36px', height: '36px', padding: 0 }}
      title={getLabel()}
      aria-label="Toggle Theme"
    >
      {themeMode === 'auto' ? (
        <Monitor size={16} className={effectiveTheme === 'dark' ? 'text-blue-400' : 'text-slate-500'} />
      ) : themeMode === 'dark' ? (
        <Moon size={16} className="text-blue-400" />
      ) : (
        <Sun size={16} className="text-amber-500" />
      )}
    </button>
  );
};

export default ThemeToggle;
