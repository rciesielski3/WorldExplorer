// components/SplashScreen.tsx
import React, { useEffect, useState } from "react";
import { Animated, Easing, View, Text, useColorScheme } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { readReduceMotionPreference } from "../context/PreferencesContext";
import { useMotion } from "../hooks/useMotion";
import { readThemePreference, type StoredThemePreference } from "../utils/themePreference";
import { fixedColors, motion, spacing } from "../theme/tokens";

const PULSE_MIN_OPACITY = 0.45;

type SplashPalette = { background: string; title: string; spinner: string };

const Mark = ({ color }: { color: string }) => (
  <MaterialCommunityIcons name="earth" size={56} color={color} />
);

/**
 * Looping fade of the mark; only mounted when motion is allowed. Uses the core
 * Animated API (the splash renders before any screen exists, so there is no
 * focus to pause on) and stops the loop on unmount.
 */
const PulsingMark = ({ color }: { color: string }) => {
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const step = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: motion.duration.enter,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([step(PULSE_MIN_OPACITY), step(1)]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View testID="splash-pulse" style={{ opacity }}>
      <Mark color={color} />
    </Animated.View>
  );
};

/**
 * SplashScreen - Displayed while theme preference is loading from storage.
 * Shows app name and a mark (pulsing, or static when motion is reduced) to
 * prevent theme flash on startup. It owns no timers: it lasts exactly as long
 * as the caller keeps it mounted.
 *
 * Note: Uses static colors (not useTheme) to avoid a circular dependency; the
 * splash appears only before the theme context is available. It reads the stored
 * theme choice itself and follows it (or the OS scheme) so dark users do not get
 * a white flash. Before the choice is known it follows the OS scheme.
 */
export function SplashScreen() {
  const { reduced: osOrContextReduced } = useMotion();
  // The splash can render before PreferencesProvider exists, so read the stored
  // in-app preference itself and stay static until it is known.
  const [storedReduced, setStoredReduced] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    void readReduceMotionPreference().then((value) => {
      if (mounted) setStoredReduced(value);
    });
    return () => {
      mounted = false;
    };
  }, []);
  const systemScheme = useColorScheme();
  const [storedTheme, setStoredTheme] = useState<StoredThemePreference | null>(null);
  useEffect(() => {
    let mounted = true;
    void readThemePreference().then((value) => {
      if (mounted) setStoredTheme(value);
    });
    return () => {
      mounted = false;
    };
  }, []);
  const dark = storedTheme === "dark" || (storedTheme !== "light" && systemScheme === "dark");
  const colors: SplashPalette = dark ? fixedColors.splashDark : fixedColors.splash;
  const reduced = osOrContextReduced || storedReduced !== false;
  const { t } = useTranslation();

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`WorldExplorer, ${t("loading")}`}
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.lg,
        backgroundColor: colors.background,
      }}
    >
      <Text
        style={{
          fontSize: 28,
          fontWeight: "bold",
          color: colors.title,
          marginBottom: spacing.lg,
          textAlign: "center",
        }}
      >
        WorldExplorer
      </Text>
      {reduced ? <Mark color={colors.spinner} /> : <PulsingMark color={colors.spinner} />}
    </View>
  );
}
