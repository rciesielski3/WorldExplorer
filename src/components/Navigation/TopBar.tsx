import React from "react";
import { View, Text, Pressable, ViewStyle } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as Haptics from "expo-haptics";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import { BackButton } from "../ui/BackButton";

interface TopBarProps {
  title?: string;
  showAppName?: boolean;
  onSettingsPress?: () => void;
  showBack?: boolean;
  onBackPress?: () => void;
  testID?: string;
}

export function TopBar({
  title,
  showAppName = false,
  onSettingsPress,
  showBack = false,
  onBackPress,
  testID,
}: TopBarProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const handleSettingsPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSettingsPress?.();
  };

  const handleBackPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onBackPress?.();
  };

  return (
    <View
      testID={testID}
      style={{
        paddingTop: insets.top,
        paddingHorizontal: commonTokens.spacing.md,
        // A minimum, so the 48dp back button and large fonts are never clipped.
        paddingBottom: commonTokens.spacing.xs,
        minHeight: 56 + insets.top,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        // No bar of its own: the screen backdrop runs behind it and the status bar.
        backgroundColor: "transparent",
      }}
    >
      {/* Left Content */}
      <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
        {showBack && <BackButton onPress={handleBackPress} />}
        <Text
          style={{
            flexShrink: 1,
            fontSize: showAppName
              ? commonTokens.typography.display.fontSize
              : commonTokens.typography.titleLg.fontSize,
            fontWeight: showAppName ? "bold" : "600",
            fontFamily: showAppName
              ? commonTokens.typography.display.fontFamily
              : commonTokens.typography.titleLg.fontFamily,
            color: showAppName ? theme.colors.primary : theme.colors.text,
          }}
        >
          {showAppName ? "WorldExplorer" : title}
        </Text>
      </View>

      {/* Right Content */}
      {onSettingsPress && (
        <Pressable
          onPress={handleSettingsPress}
          style={{
            minWidth: commonTokens.touchTarget.minimum,
            minHeight: commonTokens.touchTarget.minimum,
            alignItems: "center",
            justifyContent: "center",
          }}
          accessibilityRole="button"
          accessibilityLabel={t("settings")}
        >
          <MaterialCommunityIcons name="cog" size={24} color={theme.colors.primary} />
        </Pressable>
      )}
    </View>
  );
}
