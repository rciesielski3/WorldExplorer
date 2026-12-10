import React, { useRef } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../context/ThemeContext";
import { logger } from "../../../utils/logger";
import type { ApiError } from "../../../types/errors";
import {
  commonTokens,
  spacing,
  radius,
  typography,
  type ThemeColors,
  darkTheme,
  lightTheme,
} from "../../../theme/tokens";

interface ErrorCardProps {
  error: ApiError;
  onRetry?: () => void | Promise<void>;
  onDismiss?: () => void;
  showRetryButton?: boolean;
  showDismissButton?: boolean;
  testID?: string;
}

/**
 * ErrorCard - Displays API errors with optional retry and dismiss buttons
 *
 * Features:
 * - Shows error message and icon
 * - Retryable errors show retry button with haptic feedback
 * - Optional dismiss button
 * - Theme-aware styling using design tokens
 * - Accessible with proper labels
 *
 * Usage:
 * ```tsx
 * {error && (
 *   <ErrorCard
 *     error={error}
 *     onRetry={handleRetry}
 *     showRetryButton={error.retryable}
 *   />
 * )}
 * ```
 */
const ErrorCard: React.FC<ErrorCardProps> = ({
  error,
  onRetry,
  onDismiss,
  showRetryButton = true,
  showDismissButton = false,
  testID = "error-card",
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const colors = theme.colors;
  const isRetryable = error.retryable && showRetryButton;
  // A second tap while the first retry is still running must not start another one.
  const retrying = useRef(false);

  const handleRetryPress = async () => {
    if (retrying.current || !onRetry) return;
    retrying.current = true;
    try {
      // Feedback only: a failing haptic engine (throwing or returning a
      // non-promise) must not block the retry nor leave the guard set.
      try {
        void Promise.resolve(Haptics.selectionAsync()).catch(() => undefined);
      } catch {
        // ignored
      }
      await onRetry();
    } catch (err) {
      // A failed retry leaves the card as it was, ready for another attempt.
      logger.warn("ErrorCard retry failed", {
        context: "ErrorCard",
        timestamp: new Date().toISOString(),
        metadata: { error: err instanceof Error ? err.message : String(err) },
      });
    } finally {
      retrying.current = false;
    }
  };

  const handleDismissPress = () => {
    Haptics.selectionAsync().catch(() => undefined);
    onDismiss?.();
  };

  const styles = theme.isDarkMode ? _darkStyles : _lightStyles;
  const errorIcon = getErrorIcon(error.type);

  return (
    <View
      style={styles.container}
      testID={testID}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`${t("error")}: ${error.message}`}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <MaterialCommunityIcons name={errorIcon} size={24} color={colors.error} />
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.errorMessage}>{error.message}</Text>
          {error.statusCode ? (
            <Text style={styles.statusCode}>{t("errorCode", { code: error.statusCode })}</Text>
          ) : null}
        </View>
      </View>

      {(isRetryable || showDismissButton) && (
        <View style={styles.actionRow}>
          {isRetryable && (
            <TouchableOpacity
              style={[styles.button, styles.retryButton]}
              onPress={handleRetryPress}
              activeOpacity={0.75}
              accessible
              accessibilityRole="button"
              accessibilityLabel={t("a11yRetry")}
            >
              <MaterialCommunityIcons
                name="reload"
                size={16}
                color={colors.error}
                style={styles.buttonIcon}
              />
              <Text style={styles.retryButtonText}>{t("a11yRetry")}</Text>
            </TouchableOpacity>
          )}

          {showDismissButton && (
            <TouchableOpacity
              style={[styles.button, styles.dismissButton]}
              onPress={handleDismissPress}
              activeOpacity={0.75}
              accessible
              accessibilityRole="button"
              accessibilityLabel={t("a11yDismiss")}
            >
              <MaterialCommunityIcons
                name="close"
                size={16}
                color={colors.textSecondary}
                style={styles.buttonIcon}
              />
              <Text style={styles.dismissButtonText}>{t("a11yDismiss")}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

function getErrorIcon(
  errorType: "NETWORK" | "NOT_FOUND" | "INVALID_DATA" | "UNAUTHORIZED" | "SERVER_ERROR" | "UNKNOWN",
): string {
  switch (errorType) {
    case "NETWORK":
      return "wifi-off";
    case "NOT_FOUND":
      return "file-question-outline";
    case "INVALID_DATA":
      return "alert-circle-outline";
    case "UNAUTHORIZED":
      return "lock-outline";
    case "SERVER_ERROR":
      return "server-network-off";
    default:
      return "alert-outline";
  }
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      backgroundColor: colors.errorBg,
      borderWidth: 1,
      borderColor: colors.errorBorder,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    content: {
      flexDirection: "row",
      marginBottom: spacing.md,
    },
    iconContainer: {
      width: 32,
      height: 32,
      borderRadius: radius.sm,
      backgroundColor: colors.errorIconBg,
      justifyContent: "center",
      alignItems: "center",
      marginRight: spacing.md,
      flexShrink: 0,
    },
    textContainer: {
      flex: 1,
      justifyContent: "center",
    },
    errorMessage: {
      ...typography.bodyMd,
      color: colors.text,
      lineHeight: 19,
      marginBottom: spacing.xs,
    },
    statusCode: {
      ...typography.bodySm,
      color: colors.textSecondary,
    },
    actionRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.errorBorder,
    },
    button: {
      flex: 1,
      minWidth: 120,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: commonTokens.touchTarget.minimum,
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
    },
    retryButton: {
      backgroundColor: colors.errorBg,
      borderWidth: 1,
      borderColor: colors.errorBorder,
    },
    dismissButton: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonIcon: {
      marginRight: spacing.xs,
    },
    retryButtonText: {
      ...typography.titleMd,
      color: colors.error,
      fontWeight: "600",
    },
    dismissButtonText: {
      ...typography.titleMd,
      color: colors.textSecondary,
      fontWeight: "600",
    },
  });
}

// Pre-compute style sheets once per theme to avoid StyleSheet.create on every render
const _darkStyles = createStyles(darkTheme.colors);
const _lightStyles = createStyles(lightTheme.colors);

export default ErrorCard;
