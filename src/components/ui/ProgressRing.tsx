import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { motion } from "../../../theme/tokens";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface ProgressRingProps {
  size: number;
  strokeWidth: number;
  /** 0..1; values outside the range are clamped and NaN counts as 0. */
  progress: number;
  /** Arc colour. Defaults to `colors.primary`. */
  color?: string;
  /** Track colour. Defaults to `colors.surfaceVariant`. */
  trackColor?: string;
  accessibilityLabel: string;
  /** Drawn in the centre of the ring. */
  children?: React.ReactNode;
}

export function clampProgress(progress: number): number {
  if (Number.isNaN(progress)) return 0;
  return Math.min(1, Math.max(0, progress));
}

export function ProgressRing({
  size,
  strokeWidth,
  progress,
  color,
  trackColor,
  accessibilityLabel,
  children,
}: ProgressRingProps) {
  const { theme } = useTheme();
  const { reduced } = useMotion();

  const clamped = clampProgress(progress);
  const radius = Math.max(0, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  // Fills from empty on first mount, then follows the value; reduced motion
  // jumps straight to the value.
  const filled = useSharedValue(reduced ? clamped : 0);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(filled);
      filled.value = clamped;
    } else {
      filled.value = withTiming(clamped, { duration: motion.duration.celebrate });
    }
    return () => cancelAnimation(filled);
  }, [clamped, reduced, filled]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - filled.value),
  }));

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={styles.rotated}
        importantForAccessibility="no-hide-descendants"
      >
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={trackColor ?? theme.colors.surfaceVariant}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={color ?? theme.colors.primary}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          animatedProps={animatedProps}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rotated: { transform: [{ rotate: "-90deg" }] },
  center: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
});
