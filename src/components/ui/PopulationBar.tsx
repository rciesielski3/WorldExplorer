import React, { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { commonTokens } from "../../../theme/tokens";
import { formatPopulation } from "../../../utils/formatters";
import { MIN_SHOWN_SHARE_PERCENT, getWorldShare } from "../../../utils/worldPopulation";
import { Card } from "./Card";

export interface PopulationBarProps {
  population: number;
  worldPopulation: number;
}

/** Fill duration of the one-off entry animation. */
export const POPULATION_FILL_MS = 1200;
/** Smallest drawn fill so a tiny country still shows a mark; the label has the real value. */
export const MIN_FILL_PERCENT = 2;

const BAR_HEIGHT = 8;

const formatPercent = (percent: number, language: string): string =>
  percent.toLocaleString(language, {
    maximumFractionDigits: percent < 1 ? 2 : 1,
    minimumFractionDigits: 0,
  });

/**
 * Country share of the world population: value, filling bar and a
 * "≈ x % of world population" label. Renders nothing without a positive
 * population. The bar fills once on entry (none when motion is reduced).
 */
export function PopulationBar({ population, worldPopulation }: PopulationBarProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const share = getWorldShare(population, worldPopulation);
  const target = share === null ? 0 : Math.max(MIN_FILL_PERCENT, share);
  const fill = useSharedValue(reduced ? target : 0);
  // The fill plays once per mount. `reduced` is true until preferences load, so
  // a bar that first rendered then still starts from 0 once motion is allowed.
  const played = useRef(false);

  useEffect(() => {
    if (reduced) {
      fill.value = target;
      return;
    }
    if (!played.current) {
      played.current = true;
      fill.value = 0;
    }
    fill.value = withTiming(target, {
      duration: POPULATION_FILL_MS,
      easing: Easing.bezier(0.33, 1, 0.68, 1),
    });
    return () => cancelAnimation(fill);
  }, [reduced, target, fill]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value}%` }));

  if (share === null) return null;

  const { colors, tileGradient } = theme;
  const value = formatPopulation(population, i18n.language) ?? String(population);
  const shareLabel =
    share < MIN_SHOWN_SHARE_PERCENT
      ? t("populationWorldShareTiny", {
          percent: formatPercent(MIN_SHOWN_SHARE_PERCENT, i18n.language),
        })
      : t("populationWorldShare", { percent: formatPercent(share, i18n.language) });

  return (
    <Card
      variant="glass"
      gradient={tileGradient}
      testID="population-bar"
      accessibilityLabel={`${t("population")}: ${value}. ${shareLabel}`}
      style={styles.card}
    >
      <View style={styles.header}>
        <View style={styles.title}>
          <MaterialCommunityIcons name="account-group" size={22} color={colors.textSubtle} />
          <Text style={[styles.label, { color: colors.textSubtle }]}>{t("population")}</Text>
        </View>
        <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
      </View>
      <View
        testID="population-bar-track"
        style={[styles.track, { backgroundColor: colors.surfaceVariant }]}
      >
        <Animated.View
          testID="population-bar-fill"
          style={[styles.fill, { backgroundColor: colors.primaryFill }, fillStyle]}
        />
      </View>
      <Text style={[styles.share, { color: colors.textSubtle }]}>{shareLabel}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: commonTokens.spacing.md },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: commonTokens.spacing.xs,
  },
  title: { flexDirection: "row", alignItems: "center", gap: commonTokens.spacing.xs },
  label: { ...commonTokens.typography.bodyMd },
  value: { ...commonTokens.typography.titleLg },
  track: {
    height: BAR_HEIGHT,
    borderRadius: commonTokens.borderRadius.full,
    overflow: "hidden",
    marginTop: commonTokens.spacing.sm,
  },
  fill: { height: BAR_HEIGHT, borderRadius: commonTokens.borderRadius.full },
  share: { ...commonTokens.typography.bodyMd, marginTop: commonTokens.spacing.xs },
});
