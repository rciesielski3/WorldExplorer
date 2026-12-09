import React, { useEffect, useState } from "react";
import { DimensionValue, LayoutChangeEvent, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { radius as radiusTokens } from "../../../theme/tokens";

export interface SkeletonProps {
  height: number;
  width?: number | string;
  radius?: number;
}

const SHIMMER_MS = 1400;
const SHIMMER_WIDTH_RATIO = 0.6;

/** Placeholder block for loading states. Shimmers only when motion is allowed. */
export function Skeleton({ height, width = "100%", radius = radiusTokens.lg }: SkeletonProps) {
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const [measured, setMeasured] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: SHIMMER_MS, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [reduced, progress]);

  const bandWidth = measured * SHIMMER_WIDTH_RATIO;
  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -bandWidth + progress.value * (measured + bandWidth) }],
  }));

  const onLayout = (e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.width);

  return (
    <View
      testID="skeleton"
      onLayout={reduced ? undefined : onLayout}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        height,
        width: width as DimensionValue,
        borderRadius: radius,
        backgroundColor: theme.colors.surfaceVariant,
        overflow: "hidden",
      }}
    >
      {!reduced && (
        <Animated.View
          testID="skeleton-shimmer"
          style={[StyleSheet.absoluteFill, { width: bandWidth }, shimmerStyle]}
        >
          <LinearGradient
            colors={["transparent", theme.colors.surfaceGlass, "transparent"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}
