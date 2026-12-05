import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
type ThemeContextValue = { theme: Theme; toggleTheme: () => void };

const STORAGE_KEY = "atelier.color-mode.v1";
const AtelierThemeContext = createContext<ThemeContextValue | null>(null);

export function AtelierThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // The selected theme still applies for this session when storage is unavailable.
    }
  }, [theme]);

  const toggleTheme = () => setTheme((current) => (current === "light" ? "dark" : "light"));

  return (
    <AtelierThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </AtelierThemeContext.Provider>
  );
}

export function useAtelierTheme() {
  const value = useContext(AtelierThemeContext);
  if (!value) throw new Error("The Atelier theme must be used inside its provider.");
  return value;
}
