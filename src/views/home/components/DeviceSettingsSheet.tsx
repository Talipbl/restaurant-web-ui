import React from 'react';
import { Sun, Moon, MonitorSmartphone } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { useTheme, type ThemeMode } from '../../../context/ThemeContext';
import { BottomSheet } from '../../../components/touch/BottomSheet';

const LANGUAGES = [
  { cultureName: 'tr', displayName: 'Türkçe' },
  { cultureName: 'en', displayName: 'English' },
  { cultureName: 'ru', displayName: 'Русский' },
];

export interface DeviceSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Operasyon personelinin cihaz tercihleri (dil, tema). Yönetim izni gerektirmez ve şube kutusunda
 * çalışır; yönetim alanındaki Sistem Ayarları ekranının yerine geçmez.
 */
export const DeviceSettingsSheet: React.FC<DeviceSettingsSheetProps> = ({ isOpen, onClose }) => {
  const { l, currentLanguage, changeLanguage } = useLocalization();
  const { themeMode, setThemeMode } = useTheme();

  const themeOptions: { mode: ThemeMode; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { mode: 'light', label: l('ThemeLight', 'Açık'), icon: Sun },
    { mode: 'dark', label: l('ThemeDark', 'Koyu'), icon: Moon },
    { mode: 'auto', label: l('ThemeAuto', 'Sistem'), icon: MonitorSmartphone },
  ];

  const optionClass = (selected: boolean) =>
    `min-h-[48px] flex-1 flex items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold active:scale-[0.98] ${
      selected
        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
    }`;

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={l('DeviceSettings', 'Cihaz ayarları')}>
      <div className="flex flex-col gap-6 pb-2" data-testid="device-settings-sheet">
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {l('Language', 'Dil')}
          </h3>
          <div className="flex gap-2" role="group" aria-label={l('Language', 'Dil')}>
            {LANGUAGES.map((lang) => (
              <button
                key={lang.cultureName}
                type="button"
                aria-pressed={currentLanguage === lang.cultureName}
                data-testid={`device-language-${lang.cultureName}`}
                className={optionClass(currentLanguage === lang.cultureName)}
                onClick={() => void changeLanguage(lang.cultureName)}
              >
                {lang.displayName}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {l('Theme', 'Tema')}
          </h3>
          <div className="flex gap-2" role="group" aria-label={l('Theme', 'Tema')}>
            {themeOptions.map(({ mode, label, icon: Icon }) => (
              <button
                key={mode}
                type="button"
                aria-pressed={themeMode === mode}
                data-testid={`device-theme-${mode}`}
                className={optionClass(themeMode === mode)}
                onClick={() => setThemeMode(mode)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </BottomSheet>
  );
};

export default DeviceSettingsSheet;
