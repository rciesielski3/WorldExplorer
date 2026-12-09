import React from "react";
import { act, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider } from "../../../../context/ThemeContext";
import { darkTheme, lightTheme } from "../../../../theme/tokens";

export type Mode = "light" | "dark";
export const MODES: Mode[] = ["light", "dark"];

export const themeFor = (mode: Mode) => (mode === "dark" ? darkTheme : lightTheme);

/**
 * Renders `ui` inside the real ThemeProvider in the given mode. The provider
 * mounts its children only after the stored preference has loaded, so callers
 * must use the async `findBy*` queries (or `await waitFor`).
 */
export async function renderWithTheme(ui: React.ReactElement, mode: Mode = "light") {
  await AsyncStorage.setItem("app_theme_preference", mode);
  const utils = render(<ThemeProvider>{ui}</ThemeProvider>);
  // Let the provider finish reading the stored preference inside act()
  // (microtasks only, so it also works under fake timers).
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return {
    ...utils,
    /** Re-renders with a new element under the same (already mounted) provider. */
    rerenderUi: (next: React.ReactElement) => utils.rerender(<ThemeProvider>{next}</ThemeProvider>),
  };
}
