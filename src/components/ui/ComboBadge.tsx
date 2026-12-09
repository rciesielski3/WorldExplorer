import React, { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { commonTokens, motion } from "../../../theme/tokens";

/** Where the badge starts before it pops in. */
const ENTER_SCALE = 0.6;
/** Smallest streak of correct answers worth showing. */
export const MIN_COMBO = 2;

/** "×N combo" pill, shown from a streak of two correct answers. */
export function ComboBadge({ count }: { count: number }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { reduced } = useMotion();
  const visible = Number.isFinite(count) && count >= MIN_COMBO;
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!visible) return;
    if (reduced) {
      cancelAnimation(scale);
      scale.value = 1;
      return;
    }
    scale.value = ENTER_SCALE;
    scale.value = withSpring(1, motion.spring.pop);
    return () => cancelAnimation(scale);
  }, [count, visible, reduced, scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const label = t("quizCombo", { count });

  return (
    <View testID="combo-slot" style={{ minHeight: commonTokens.combo.slotMinHeight }}>
      {visible ? (
        <Animated.View
          testID="combo-badge"
          accessible
          accessibilityRole="text"
          accessibilityLabel={label}
          accessibilityLiveRegion="polite"
          style={[
            {
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-end",
              gap: commonTokens.spacing.xs,
              paddingVertical: commonTokens.spacing.xs,
              paddingHorizontal: commonTokens.spacing.md,
              borderRadius: commonTokens.borderRadius.full,
              backgroundColor: theme.colors.warningStrong,
            },
            animatedStyle,
          ]}
        >
          <MaterialCommunityIcons name="fire" size={16} color={theme.colors.onAccent} />
          <Text
            style={{
              color: theme.colors.onAccent,
              fontSize: commonTokens.typography.bodySm.fontSize,
              fontFamily: commonTokens.typography.bodySm.fontFamily,
              fontWeight: "700",
            }}
          >
            {label}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
