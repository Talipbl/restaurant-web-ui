import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type EffectiveTheme = 'light' | 'dark';

interface ThemeContextType {
  themeMode: ThemeMode;
  effectiveTheme: EffectiveTheme;
  greeting: string;
  setThemeMode: (mode: ThemeMode) => void;
  cycleThemeMode: () => void;
}

const STORAGE_KEY = 'gusto_theme_mode';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function calculateAutoState(): { theme: EffectiveTheme; greeting: string } {
  const hour = new Date().getHours();
  const isNight = hour >= 18 || hour < 6;

  let greeting = 'İyi Günler';
  if (hour >= 5 && hour < 12) {
    greeting = 'Günaydın';
  } else if (hour >= 12 && hour < 18) {
    greeting = 'İyi Günler';
  } else if (hour >= 18 && hour < 22) {
    greeting = 'İyi Akşamlar';
  } else {
    greeting = 'İyi Geceler';
  }

  return {
    theme: isNight ? 'dark' : 'light',
    greeting,
  };
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'auto') {
        return saved;
      }
    } catch {}
    return 'light';
  });

  const [autoState, setAutoState] = useState(calculateAutoState);

  // Interval check every 5 minutes (300,000ms) to avoid performance overhead
  useEffect(() => {
    const updateAuto = () => setAutoState(calculateAutoState());
    updateAuto();
    const interval = setInterval(updateAuto, 300000);
    return () => clearInterval(interval);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {}
  }, []);

  const cycleThemeMode = useCallback(() => {
    setThemeModeState((prev) => {
      let next: ThemeMode;
      if (prev === 'light') next = 'dark';
      else if (prev === 'dark') next = 'auto';
      else next = 'light';

      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {}
      return next;
    });
  }, []);

  const effectiveTheme: EffectiveTheme = useMemo(() => {
    if (themeMode === 'light') return 'light';
    if (themeMode === 'dark') return 'dark';
    return autoState.theme;
  }, [themeMode, autoState.theme]);

  // Sync class on <html> element
  useEffect(() => {
    const root = document.documentElement;
    if (effectiveTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [effectiveTheme]);

  const value = useMemo(
    () => ({
      themeMode,
      effectiveTheme,
      greeting: autoState.greeting,
      setThemeMode,
      cycleThemeMode,
    }),
    [themeMode, effectiveTheme, autoState.greeting, setThemeMode, cycleThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
