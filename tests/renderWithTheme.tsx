import React from "react";
import { ThemeContext } from "../context/ThemeContext";
import type { TokenTheme } from "./contrast";
import { darkTheme } from "../theme/tokens";

/** Provides a fixed theme, without ThemeProvider's storage round trip. */
export const withTheme = (tokens: TokenTheme, children: React.ReactNode) => {
  const isDarkMode = tokens === darkTheme;
  const toggleTheme = () => undefined;
  return (
    <ThemeContext.Provider
      value={{
        theme: { ...tokens, isDarkMode, toggleTheme },
        isDarkMode,
        toggleTheme,
        themePreference: isDarkMode ? "dark" : "light",
        setThemePreference: async () => undefined,
        isLoading: false,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
