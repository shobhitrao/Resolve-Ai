import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  reducedGlass: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setReducedGlass: (reduced: boolean) => void;
}

const THEME_KEY = 'resolveai_theme';
const GLASS_KEY = 'resolveai_reduced_glass';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [reducedGlass, setReducedGlassState] = useState<boolean>(() => {
    return localStorage.getItem(GLASS_KEY) === 'true';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (reducedGlass) {
      document.documentElement.setAttribute('data-glass', 'reduced');
    } else {
      document.documentElement.removeAttribute('data-glass');
    }
    localStorage.setItem(GLASS_KEY, String(reducedGlass));
  }, [reducedGlass]);

  const setTheme = (next: ThemeMode) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const setReducedGlass = (reduced: boolean) => setReducedGlassState(reduced);

  return (
    <ThemeContext.Provider
      value={{ theme, reducedGlass, setTheme, toggleTheme, setReducedGlass }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
