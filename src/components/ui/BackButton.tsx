import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";

interface BackNavigation {
  goBack: () => void;
  navigate: (routeName: "Home") => void;
  canGoBack?: () => boolean;
}

/**
 * Back behaviour shared by the stack screens: return to the previous screen,
 * or to Home when the screen is the stack root (deep link, restored state)
 * so the button never does nothing.
 */
export function goBackOrHome(navigation: BackNavigation): void {
  if (navigation.canGoBack?.() ?? true) {
    navigation.goBack();
  } else {
    navigation.navigate("Home");
  }
}

interface BackButtonProps {
  onPress: () => void;
  /** Render the localized "Back" text next to the arrow (Country details look). */
  showLabel?: boolean;
  testID?: string;
}

/** Arrow + "Back" control matching the Country details screen, 48dp target. */
export function BackButton({ onPress, showLabel = true, testID = "back-button" }: BackButtonProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <TouchableOpacity
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t("a11yGoBack")}
      activeOpacity={0.6}
      style={styles.button}
    >
      <MaterialCommunityIcons name="arrow-left" size={24} color={theme.colors.text} />
      {showLabel && (
        <Text
          style={[
            styles.label,
            {
              color: theme.colors.text,
              fontFamily: commonTokens.typography.displayMd.fontFamily,
            },
          ]}
        >
          {t("back")}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: commonTokens.spacing.sm,
    minWidth: commonTokens.touchTarget.minimum,
    minHeight: commonTokens.touchTarget.minimum,
    paddingHorizontal: commonTokens.spacing.sm,
    borderRadius: commonTokens.borderRadius.md,
  },
  label: {
    fontSize: 15,
  },
});
