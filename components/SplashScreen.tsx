// components/SplashScreen.tsx
import React, { useEffect, useState } from "react";
import { Animated, Easing, View, Text } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { readReduceMotionPreference } from "../context/PreferencesContext";
import { useMotion } from "../hooks/useMotion";
import { fixedColors, motion, spacing } from "../theme/tokens";

const PULSE_MIN_OPACITY = 0.45;

const Mark = () => (
  <MaterialCommunityIcons name="earth" size={56} color={fixedColors.splash.spinner} />
);

/**
 * Looping fade of the mark; only mounted when motion is allowed. Uses the core
 * Animated API (the splash renders before any screen exists, so there is no
 * focus to pause on) and stops the loop on unmount.
 */
const PulsingMark = () => {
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
      <Mark />
    </Animated.View>
  );
};

/**
 * SplashScreen - Displayed while theme preference is loading from storage.
 * Shows app name and a mark (pulsing, or static when motion is reduced) to
 * prevent theme flash on startup. It owns no timers: it lasts exactly as long
 * as the caller keeps it mounted.
 *
 * Note: Uses static light theme colors (not useTheme) to avoid circular dependency.
 * The splash screen appears only during initial load before theme context is available.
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
        backgroundColor: fixedColors.splash.background,
      }}
    >
      <Text
        style={{
          fontSize: 28,
          fontWeight: "bold",
          color: fixedColors.splash.title,
          marginBottom: spacing.lg,
          textAlign: "center",
        }}
      >
        WorldExplorer
      </Text>
      {reduced ? <Mark /> : <PulsingMark />}
    </View>
  );
}
