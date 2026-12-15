import React, { useEffect, useRef, useState } from "react";
import { I18nManager, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { commonTokens, motion, radius, spacing, typography } from "../../../theme/tokens";

export interface SegmentedOption<T extends string> {
  key: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (key: T) => void;
  accessibilityLabel: string;
}

const PADDING = 3;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const [innerWidth, setInnerWidth] = useState(0);

  const count = Math.max(options.length, 1);
  const segmentWidth = innerWidth / count;
  const foundIndex = options.findIndex((o) => o.key === value);
  const hasActive = foundIndex >= 0;
  const activeIndex = Math.max(0, foundIndex);

  const offset = useSharedValue(activeIndex * segmentWidth);
  const previous = useRef({ index: activeIndex, width: segmentWidth });
  useEffect(() => {
    // In RTL the row is mirrored and `left` anchors the indicator at the right,
    // but translateX is not mirrored.
    const target = (I18nManager.isRTL ? -1 : 1) * activeIndex * segmentWidth;
    // Spring only when the active segment changes; a layout or width change
    // snaps, so the indicator does not slide in from x = 0.
    const indexChanged = previous.current.index !== activeIndex;
    previous.current = { index: activeIndex, width: segmentWidth };
    if (reduced || !indexChanged) {
      cancelAnimation(offset);
      offset.value = target;
    } else {
      offset.value = withSpring(target, motion.spring.soft);
    }
    return () => cancelAnimation(offset);
  }, [activeIndex, segmentWidth, reduced, offset]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) =>
    setInnerWidth(Math.max(0, e.nativeEvent.layout.width - PADDING * 2));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={[styles.track, { backgroundColor: theme.colors.surfaceVariant }]}
    >
      <Animated.View
        pointerEvents="none"
        testID="segmented-indicator"
        style={[
          styles.indicator,
          {
            width: segmentWidth,
            backgroundColor: theme.colors.primaryFill,
            opacity: hasActive ? 1 : 0,
          },
          indicatorStyle,
        ]}
      />
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={selected ? undefined : () => onChange(option.key)}
            style={styles.segment}
          >
            <Text
              // One line that shrinks, so large fonts never break a word in half.
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
              style={[
                styles.label,
                { color: selected ? theme.colors.onFill : theme.colors.textSubtle },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    borderRadius: radius.lg,
    padding: PADDING,
  },
  indicator: {
    position: "absolute",
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.md,
  },
  segment: {
    flex: 1,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  label: { ...typography.buttonSmall, alignSelf: "stretch", textAlign: "center" },
});
