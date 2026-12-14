import React from "react";
import { Keyboard } from "react-native";
import { StackActions } from "@react-navigation/native";
import type { NavigationContainerRef } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import type { RootStackParamList } from "../../../types/navigation";
import { useIsQuizInProgress } from "../../../hooks/useQuizInProgress";
import { FloatingNavBar } from "./FloatingNavBar";

/** Routes that show the bar. Everything else (details, results, ...) hides it. */
export const NAV_BAR_ROUTES = ["Home", "Explore", "Map", "Quiz", "Favorites"] as const;

type NavBarRoute = (typeof NAV_BAR_ROUTES)[number];

const isNavBarRoute = (name: string | undefined): name is NavBarRoute =>
  NAV_BAR_ROUTES.includes(name as NavBarRoute);

interface AppNavBarProps {
  navigationRef: Pick<
    NavigationContainerRef<RootStackParamList>,
    "navigate" | "isReady" | "getState" | "dispatch"
  >;
  /** Name of the focused route, kept in App state via onReady/onStateChange. */
  routeName: string | undefined;
}

/**
 * App-level overlay bar (decision D1): rendered over the existing Stack, so
 * the back stack is untouched and navigating uses plain `navigate`.
 */
export function AppNavBar({ navigationRef, routeName }: AppNavBarProps) {
  const { t } = useTranslation();

  const [keyboardVisible, setKeyboardVisible] = React.useState(false);
  React.useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const quizInProgress = useIsQuizInProgress();

  const items = React.useMemo(
    () => [
      { name: "Home", label: t("navHome"), icon: "home-outline" },
      { name: "Explore", label: t("explore"), icon: "earth" },
      { name: "Map", label: t("map"), icon: "map-outline" },
      { name: "Quiz", label: t("quiz"), icon: "lightbulb-outline" },
      { name: "Favorites", label: t("favorites"), icon: "heart-outline" },
    ],
    [t],
  );

  const onNavigate = React.useCallback(
    (name: string) => {
      if (!navigationRef.isReady() || name === routeName) return;
      // Pop back to a route already in the stack so the bar never grows it
      // (v7 `navigate` pushes duplicates); otherwise push as usual.
      const inStack = navigationRef.getState()?.routes.some((r) => r.name === name);
      if (inStack) {
        navigationRef.dispatch(StackActions.popTo(name));
      } else {
        navigationRef.navigate(name as NavBarRoute);
      }
    },
    [navigationRef, routeName],
  );

  const answeringQuiz = routeName === "Quiz" && quizInProgress;
  if (!isNavBarRoute(routeName) || keyboardVisible || answeringQuiz) return null;

  return (
    <FloatingNavBar
      currentRoute={routeName}
      onNavigate={onNavigate}
      items={items}
      testID="app-nav-bar"
    />
  );
}
