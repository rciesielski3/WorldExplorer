import React from "react";
import { Pressable } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";

interface NavBarIconProps {
  name: string;
  isActive: boolean;
  onPress: () => void;
  /** Icon color while active (drawn over the sliding pill). */
  color: string;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * One tab of the floating bar. Haptics are fired by the bar (only when the
 * selection changes), not here.
 */
export function NavBarIcon({
  name,
  isActive,
  onPress,
  color,
  accessibilityLabel,
  testID,
}: NavBarIconProps) {
  const { theme } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isActive }}
      testID={testID}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        minHeight: commonTokens.navBar.touchTarget,
        padding: commonTokens.spacing.sm,
      }}
    >
      <MaterialCommunityIcons
        name={name}
        size={commonTokens.navBar.iconSize}
        color={isActive ? color : theme.colors.textSecondary}
      />
    </Pressable>
  );
}
