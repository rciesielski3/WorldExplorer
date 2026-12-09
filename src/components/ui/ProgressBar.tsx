import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";

interface ProgressBarProps {
  progress: number;
  color?: string;
  /** Two stops drawn left to right over the fill. Keep both at 3:1 on the track. */
  gradient?: readonly [string, string];
  testID?: string;
}

const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 0 };

export function ProgressBar({ progress, color, gradient, testID }: ProgressBarProps) {
  const { theme } = useTheme();
  const animatedWidth = useSharedValue(0);
  const clamped = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;

  useEffect(() => {
    animatedWidth.value = withTiming(clamped * 100, { duration: 300 });
  }, [clamped, animatedWidth]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${animatedWidth.value}%`,
  }));

  return (
    <View
      testID={testID}
      style={{
        width: "100%",
        height: 4,
        backgroundColor: theme.colors.surfaceVariant,
        borderRadius: commonTokens.borderRadius.sm,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          {
            height: "100%",
            backgroundColor: color || theme.colors.primary,
            borderRadius: commonTokens.borderRadius.sm,
            overflow: "hidden",
          },
          animatedStyle,
        ]}
      >
        {gradient ? (
          <LinearGradient
            colors={gradient}
            start={GRADIENT_START}
            end={GRADIENT_END}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </Animated.View>
    </View>
  );
}
