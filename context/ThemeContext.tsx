// context/ThemeContext.tsx
import React, {
  ReactNode,
  createContext,
  useState,
  useEffect,
  useCallback,
  useContext,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { lightTheme, darkTheme, type Theme } from "../theme/tokens";
import { logger } from "../utils/logger";
import { SplashScreen } from "../components/SplashScreen";

// ─── Storage key ───────────────────────────────────────────────────────────

const THEME_STORAGE_KEY = "app_theme_preference";

// ─── Types ─────────────────────────────────────────────────────────────────

export type ThemePreference = "system" | "light" | "dark";

export type ThemeContextType = {
  /** Full theme object (colors, gradients, isDarkMode, toggleTheme) */
  theme: Theme;
  /** Convenience shortcut — same as theme.isDarkMode */
  isDarkMode: boolean;
  /** Flips the effective mode and stores it as an explicit light/dark choice. */
  toggleTheme: () => void;
  /** The user's choice: follow the OS ("system") or a fixed light/dark. */
  themePreference: ThemePreference;
  /** Applies a choice immediately and persists it (best effort). */
  setThemePreference: (preference: ThemePreference) => Promise<void>;
  /** True while the saved preference is being read from storage */
  isLoading: boolean;
};

// ─── Context ───────────────────────────────────────────────────────────────

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** Stored values: "light" and "dark" are the legacy format; anything else means "system". */
const parseStoredPreference = (raw: string | null): ThemePreference =>
  raw === "light" || raw === "dark" ? raw : "system";

// ─── Provider ──────────────────────────────────────────────────────────────

type ThemeProviderProps = {
  children: ReactNode;
};

export const ThemeProvider = ({ children }: ThemeProviderProps) => {
  const systemScheme = useColorScheme();
  const [themePreference, setPreferenceState] = useState<ThemePreference>("system");
  const [isLoading, setIsLoading] = useState(true);

  // "system" tracks the OS scheme on every render; an explicit choice ignores it.
  const isDarkMode =
    themePreference === "system" ? systemScheme === "dark" : themePreference === "dark";

  // Load persisted preference on mount
  useEffect(() => {
    let mounted = true;

    const loadTheme = async () => {
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (!mounted) return;
        setPreferenceState(parseStoredPreference(saved));
      } catch (err) {
        if (!mounted) return;
        logger.warn("Failed to load theme preference from AsyncStorage", {
          context: "ThemeProvider",
          timestamp: new Date().toISOString(),
          metadata: { error: err instanceof Error ? err.message : String(err) },
        });
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void loadTheme();
    return () => {
      mounted = false;
    };
  }, []);

  const setThemePreference = useCallback(async (preference: ThemePreference) => {
    setPreferenceState(preference);
    try {
      // "system" is the absence of a choice: older builds read any stored value
      // as an explicit light/dark theme, so remove the key instead of writing it.
      if (preference === "system") await AsyncStorage.removeItem(THEME_STORAGE_KEY);
      else await AsyncStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch (err) {
      logger.warn("Failed to save theme preference to AsyncStorage", {
        context: "ThemeProvider",
        timestamp: new Date().toISOString(),
        metadata: {
          preference,
          error: err instanceof Error ? err.message : String(err),
        },
      });
    }
  }, []);

  const toggleTheme = useCallback(() => {
    void setThemePreference(isDarkMode ? "light" : "dark");
  }, [isDarkMode, setThemePreference]);

  const activeTheme = isDarkMode ? darkTheme : lightTheme;

  const theme: Theme = {
    colors: activeTheme.colors,
    spacing: activeTheme.spacing,
    typography: activeTheme.typography,
    shadows: activeTheme.shadows,
    gradients: activeTheme.gradients,
    overlay: activeTheme.overlay,
    backdrop: activeTheme.backdrop,
    hero: activeTheme.hero,
    regionGradients: activeTheme.regionGradients,
    isDarkMode,
    toggleTheme,
  };

  const value: ThemeContextType = {
    theme,
    isDarkMode,
    toggleTheme,
    themePreference,
    setThemePreference,
    isLoading,
  };

  // Display splash screen while loading to prevent theme flash
  if (isLoading) {
    return <SplashScreen />;
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

// ─── Hook ──────────────────────────────────────────────────────────────────

export const useTheme = (): ThemeContextType => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be called within <ThemeProvider>");
  }
  return ctx;
};
