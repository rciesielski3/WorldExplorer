import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { useScreenActive } from "../../../hooks/useScreenActive";
import { commonTokens, motion } from "../../../theme/tokens";
import { triggerSuccessHaptic } from "../../../utils/haptics";
import type { MilestoneProgress } from "../../../utils/streak";
import { AnimatedNumber } from "./AnimatedNumber";
import { Card } from "./Card";
import { ProgressRing } from "./ProgressRing";

export interface StreakCardProps {
  streak: number;
  /** Seven entries, Monday first: was a quiz played that day. */
  week: boolean[];
  /** Progress to the next streak milestone (the ring). */
  milestone: MilestoneProgress;
  /** Milestone being celebrated right now (springs the flame, haptic, label). */
  celebrating?: number | null;
  testID?: string;
}

const RING_SIZE = 96;
const RING_STROKE = 8;
const FLAME_SIZE = 28;
const FLICKER_MS = 2400;
const POP_SCALE = 1.5;
const FLICKER_TILT_DEG = 4;
const FLICKER_STRETCH = 1.1;
const DOT_BORDER = 2;
const DAY_DOT = 24;
const WEEKDAY_KEYS = [
  "weekdayMon",
  "weekdayTue",
  "weekdayWed",
  "weekdayThu",
  "weekdayFri",
  "weekdaySat",
  "weekdaySun",
] as const;

/** Flame that flickers while `flicker` is true and pops once per celebration. */
function Flame({
  flicker,
  celebrating,
  color,
}: {
  flicker: boolean;
  celebrating: boolean;
  color: string;
}) {
  const wave = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    wave.value = 0;
    if (!flicker) return;
    wave.value = withRepeat(
      withTiming(1, { duration: FLICKER_MS, easing: Easing.linear }),
      -1,
      true,
    );
    return () => cancelAnimation(wave);
  }, [flicker, wave]);

  useEffect(() => {
    if (!celebrating) return;
    pop.value = POP_SCALE;
    pop.value = withSpring(1, motion.spring.pop);
    return () => cancelAnimation(pop);
  }, [celebrating, pop]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${interpolate(wave.value, [0, 1], [-FLICKER_TILT_DEG, FLICKER_TILT_DEG])}deg` },
      { scaleY: interpolate(wave.value, [0, 1], [1, FLICKER_STRETCH]) * pop.value },
      { scaleX: pop.value },
    ],
  }));

  return (
    <Animated.View style={style}>
      <MaterialCommunityIcons name="fire" size={FLAME_SIZE} color={color} />
    </Animated.View>
  );
}

/**
 * Streak summary: flame and day count inside a ring that fills towards the next
 * milestone (7 / 30 / 100 / 365), plus this week's activity. The flame only
 * flickers while the streak is above 0 and the screen is active; nothing loops
 * or celebrates under reduced motion.
 */
export function StreakCard({
  streak,
  week,
  milestone,
  celebrating = null,
  testID = "streak-card",
}: StreakCardProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const active = useScreenActive();
  const { colors } = theme;

  const celebrate = celebrating !== null && !reduced;
  useEffect(() => {
    if (celebrate) void triggerSuccessHaptic();
  }, [celebrate]);

  const remaining = milestone.target === null ? 0 : milestone.target - Math.floor(streak);
  const nextText =
    milestone.target === null
      ? t("streakMilestoneMax")
      : t("streakNextMilestone", { target: milestone.target, remaining: Math.max(remaining, 0) });
  const daysActive = week.filter(Boolean).length;
  const weekText = t("streakWeekActive", { count: daysActive });
  const summary = `${t("streakDays", { count: streak })}. ${nextText}. ${weekText}`;

  return (
    <Card variant="glass" testID={testID} accessibilityLabel={summary}>
      <View style={styles.row}>
        <ProgressRing
          size={RING_SIZE}
          strokeWidth={RING_STROKE}
          progress={milestone.progress}
          color={colors.primary}
          accessibilityLabel={t("streakRingA11y")}
        >
          <Flame
            flicker={streak > 0 && !reduced && active}
            celebrating={celebrate}
            color={colors.warning}
          />
          <AnimatedNumber
            value={streak}
            testID={`${testID}-count`}
            style={[styles.count, { color: colors.text }]}
          />
        </ProgressRing>
        <View style={styles.info}>
          <Text style={[styles.title, { color: colors.text }]}>
            {t("streakDays", { count: streak })}
          </Text>
          <Text style={[styles.sub, { color: colors.textSubtle }]}>{nextText}</Text>
          {celebrate && (
            <Text
              testID={`${testID}-celebration`}
              accessibilityLiveRegion="polite"
              style={[
                styles.celebration,
                // `warningStrong` is a fill: as text on the dark glass card it is under AA.
                { color: theme.isDarkMode ? colors.warning : colors.warningStrong },
              ]}
            >
              {t("streakMilestoneReached", { target: celebrating })}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.week} testID={`${testID}-week`}>
        {WEEKDAY_KEYS.map((key, i) => (
          <View key={key} style={styles.day}>
            <View
              testID={`${testID}-day-${i}`}
              style={[
                styles.dot,
                week[i]
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { borderColor: colors.border },
              ]}
            />
            <Text style={[styles.dayLabel, { color: colors.textSubtle }]}>{t(key)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: commonTokens.spacing.md },
  info: { flex: 1 },
  title: { ...commonTokens.typography.titleLg },
  sub: { ...commonTokens.typography.bodyMd, marginTop: commonTokens.spacing.xs },
  celebration: { ...commonTokens.typography.titleMd, marginTop: commonTokens.spacing.xs },
  count: { ...commonTokens.typography.titleLg, fontVariant: ["tabular-nums"] },
  week: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: commonTokens.spacing.md,
  },
  day: { alignItems: "center", flex: 1, gap: commonTokens.spacing.xs },
  dot: { width: DAY_DOT, height: DAY_DOT, borderRadius: DAY_DOT / 2, borderWidth: DOT_BORDER },
  dayLabel: { ...commonTokens.typography.bodySm },
});
