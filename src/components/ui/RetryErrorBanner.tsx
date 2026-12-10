import React from "react";
import { View, Text, TouchableOpacity, Animated, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { commonTokens, motion, radius, spacing, typography } from "../../../theme/tokens";

interface RetryErrorBannerProps {
  visible: boolean;
  error?: Error | string;
  onRetry: () => void;
  onDismiss?: () => void;
  retryCount?: number;
  maxRetries?: number;
  isRetrying?: boolean;
  showDismiss?: boolean;
}

export const RetryErrorBanner: React.FC<RetryErrorBannerProps> = ({
  visible,
  error,
  onRetry,
  onDismiss,
  retryCount = 0,
  maxRetries = 3,
  isRetrying = false,
  showDismiss = true,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { reduced } = useMotion();
  const colors = theme.colors;
  const [opacity] = React.useState(() => new Animated.Value(0));

  // Fade only: the banner takes the height its text needs, so it survives large fonts.
  React.useEffect(() => {
    if (!visible) {
      opacity.setValue(0);
      return undefined;
    }
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: reduced ? 0 : motion.duration.micro,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, reduced, opacity]);

  if (!visible) {
    return null;
  }

  const errorMessage = typeof error === "string" ? error : error?.message || t("errorGeneric");

  return (
    <Animated.View
      testID="retry-error-banner"
      accessibilityRole="alert"
      style={[styles.container, { opacity, backgroundColor: colors.errorFill }]}
    >
      <View style={styles.message}>
        <MaterialCommunityIcons
          name="alert-circle"
          size={20}
          color={colors.onFill}
          style={styles.icon}
        />
        <View style={styles.textContainer}>
          <Text style={[styles.errorText, { color: colors.onFill }]}>{errorMessage}</Text>
          {retryCount > 0 && maxRetries > 0 && (
            <Text style={[styles.retryInfo, { color: colors.onFill }]}>
              {t("retryAttempt", { count: retryCount, max: maxRetries })}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.actions}>
        {!isRetrying && (
          <TouchableOpacity
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel={t("a11yRetry")}
            style={[styles.button, { borderColor: colors.onFill }]}
          >
            <MaterialCommunityIcons
              name="refresh"
              size={16}
              color={colors.onFill}
              style={styles.buttonIcon}
            />
            <Text style={[styles.buttonText, { color: colors.onFill }]}>{t("a11yRetry")}</Text>
          </TouchableOpacity>
        )}

        {showDismiss && onDismiss && !isRetrying && (
          <TouchableOpacity
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={t("a11yDismiss")}
            style={styles.button}
          >
            <MaterialCommunityIcons
              name="close"
              size={16}
              color={colors.onFill}
              style={styles.buttonIcon}
            />
            <Text style={[styles.buttonText, { color: colors.onFill }]}>{t("a11yDismiss")}</Text>
          </TouchableOpacity>
        )}

        {isRetrying && (
          <Text style={[styles.retryingText, { color: colors.onFill }]}>{t("retrying")}</Text>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
  },
  message: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  icon: {
    marginRight: spacing.sm,
    marginTop: 2,
  },
  textContainer: {
    flex: 1,
  },
  errorText: {
    ...typography.bodyMd,
    fontWeight: "500",
  },
  retryInfo: {
    ...typography.bodySm,
    marginTop: 2,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  button: {
    minHeight: commonTokens.touchTarget.minimum,
    minWidth: commonTokens.touchTarget.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonIcon: {
    marginRight: spacing.xs,
  },
  buttonText: {
    ...typography.titleMd,
  },
  retryingText: {
    ...typography.bodyMd,
    fontWeight: "500",
  },
});
