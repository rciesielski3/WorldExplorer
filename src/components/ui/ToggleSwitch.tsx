import React from "react";
import { Pressable, View, Text } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { triggerLightHaptic } from "../../../utils/haptics";
import { commonTokens, motion } from "../../../theme/tokens";

const TRACK_WIDTH = 56;
const THUMB_SIZE = 28;
const TRACK_PADDING = commonTokens.spacing.xs;
/** Distance the thumb travels so it stops flush with the padded track end. */
const THUMB_TRAVEL = TRACK_WIDTH - THUMB_SIZE - TRACK_PADDING * 2;

interface ToggleSwitchProps {
  value: boolean;
  onToggle: (value: boolean) => void;
  label?: string;
  accessibilityLabel?: string;
  /** Icon shown in the thumb when `value` is true. Defaults to the dark-mode "weather-night" icon. */
  iconOn?: string;
  /** Icon shown in the thumb when `value` is false. Defaults to the light-mode "white-balance-sunny" icon. */
  iconOff?: string;
  testID?: string;
}

export function ToggleSwitch({
  value,
  onToggle,
  label,
  accessibilityLabel,
  iconOn = "weather-night",
  iconOff = "white-balance-sunny",
  testID,
}: ToggleSwitchProps) {
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const translateX = useSharedValue(value ? THUMB_TRAVEL : 0);

  // The thumb follows `value`, so a parent that rejects the toggle leaves it put.
  React.useEffect(() => {
    const target = value ? THUMB_TRAVEL : 0;
    if (reduced) {
      cancelAnimation(translateX);
      translateX.value = target;
    } else {
      translateX.value = withSpring(target, motion.spring.pop);
    }
    return () => cancelAnimation(translateX);
  }, [value, reduced, translateX]);

  const handleToggle = () => {
    void triggerLightHaptic();
    onToggle(!value);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: commonTokens.spacing.md }}>
      {label && (
        <Text
          style={{ color: theme.colors.text, fontSize: commonTokens.typography.bodyMd.fontSize }}
        >
          {label}
        </Text>
      )}
      <Pressable
        onPress={handleToggle}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        accessibilityLabel={accessibilityLabel || label}
        testID={testID}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        style={{
          width: TRACK_WIDTH,
          height: 32,
          borderRadius: 16,
          backgroundColor: value ? theme.colors.primaryFill : theme.colors.switchTrackOff,
          justifyContent: "center",
          paddingLeft: TRACK_PADDING,
          ...theme.shadows.sm,
        }}
      >
        <Animated.View
          testID={testID ? `${testID}-thumb` : undefined}
          style={[
            {
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: THUMB_SIZE / 2,
              backgroundColor: value ? theme.colors.onFill : theme.colors.switchThumb,
              justifyContent: "center",
              alignItems: "center",
            },
            animatedStyle,
          ]}
        >
          <MaterialCommunityIcons
            name={value ? iconOn : iconOff}
            size={16}
            color={value ? theme.colors.primaryFill : theme.colors.switchTrackOff}
            testID={testID ? `${testID}-icon` : undefined}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}
