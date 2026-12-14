import React from "react";
import { Pressable, StyleSheet, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  /** Sizes the outer pressable, e.g. to stretch a card to the height of its row. */
  containerStyle?: ViewStyle;
  elevation?: "sm" | "md" | "lg";
  /**
   * `glass` fills with `surfaceGlass` (surface at ~78 % alpha) plus a hairline
   * border so the animated backdrop shows through. It skips the drop shadow,
   * which Android would render through the translucent fill.
   */
  variant?: "solid" | "glass";
  /** Opaque background drawn behind the content, in place of the variant's fill. */
  gradient?: readonly [string, string];
  testID?: string;
  accessibilityLabel?: string;
}

export function Card({
  children,
  onPress,
  style,
  containerStyle,
  elevation = "sm",
  variant = "solid",
  gradient,
  testID = "card",
  accessibilityLabel,
}: CardProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      testID={testID}
      style={containerStyle}
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={accessibilityLabel}
      onPressIn={onPress ? () => (scale.value = withSpring(1.02)) : undefined}
      onPressOut={onPress ? () => (scale.value = withSpring(1)) : undefined}
    >
      <Animated.View
        testID={`${testID}-surface`}
        style={[
          {
            backgroundColor: variant === "glass" ? theme.colors.surfaceGlass : theme.colors.surface,
            borderRadius: commonTokens.borderRadius.lg,
            padding: commonTokens.spacing.md,
          },
          variant === "glass"
            ? { borderWidth: 1, borderColor: theme.colors.border }
            : commonTokens.shadows[elevation],
          animatedStyle,
          style,
        ]}
      >
        {gradient ? (
          <LinearGradient
            testID={`${testID}-gradient`}
            colors={gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: commonTokens.borderRadius.lg - 1 }]}
          />
        ) : null}
        {children}
      </Animated.View>
    </Pressable>
  );
}
