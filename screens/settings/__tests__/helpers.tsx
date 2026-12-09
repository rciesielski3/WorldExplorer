import React from "react";
import { act, render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider } from "../../../context/ThemeContext";
import { PreferencesProvider } from "../../../context/PreferencesContext";
// Side effect: initializes the shared i18next instance with the English resources.
import "../../../i18n";

const METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** Renders `ui` under the real theme and preference providers and waits for both to load. */
export async function renderSection(ui: React.ReactElement, theme: "light" | "dark" = "light") {
  await AsyncStorage.clear();
  await AsyncStorage.setItem("app_theme_preference", theme);
  const view = render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <PreferencesProvider>{ui}</PreferencesProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return view;
}
