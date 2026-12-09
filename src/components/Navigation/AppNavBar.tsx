import React from "react";
import type { NavigationContainerRef } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../context/ThemeContext";
import type { RootStackParamList } from "../../../types/navigation";
import { FloatingNavBar } from "./FloatingNavBar";

/** Routes that show the bar. Everything else (details, results, ...) hides it. */
export const NAV_BAR_ROUTES = ["Home", "Explore", "Map", "Quiz", "Settings"] as const;

type NavBarRoute = (typeof NAV_BAR_ROUTES)[number];

const isNavBarRoute = (name: string | undefined): name is NavBarRoute =>
  NAV_BAR_ROUTES.includes(name as NavBarRoute);

interface AppNavBarProps {
  navigationRef: Pick<NavigationContainerRef<RootStackParamList>, "navigate" | "isReady">;
  /** Name of the focused route, kept in App state via onReady/onStateChange. */
  routeName: string | undefined;
}

/**
 * App-level overlay bar (decision D1): rendered over the existing Stack, so
 * the back stack is untouched and navigating uses plain `navigate`.
 */
export function AppNavBar({ navigationRef, routeName }: AppNavBarProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();

  const items = React.useMemo(
    () => [
      { name: "Home", label: t("navHome"), icon: "home-outline", color: theme.colors.primary },
      { name: "Explore", label: t("explore"), icon: "earth", color: theme.colors.primary },
      { name: "Map", label: t("map"), icon: "map-outline", color: theme.colors.primary },
      { name: "Quiz", label: t("quiz"), icon: "lightbulb-outline", color: theme.colors.primary },
      { name: "Settings", label: t("settings"), icon: "cog-outline", color: theme.colors.primary },
    ],
    [t, theme.colors.primary],
  );

  const onNavigate = React.useCallback(
    (name: string) => {
      if (!navigationRef.isReady()) return;
      navigationRef.navigate(name as NavBarRoute);
    },
    [navigationRef],
  );

  if (!isNavBarRoute(routeName)) return null;

  return (
    <FloatingNavBar
      currentRoute={routeName}
      onNavigate={onNavigate}
      items={items}
      testID="app-nav-bar"
    />
  );
}
