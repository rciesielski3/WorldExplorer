import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useTheme } from "../../../context/ThemeContext";
import { triggerLightHaptic } from "../../../utils/haptics";
import {
  commonTokens,
  spacing,
  radius,
  typography,
  type ThemeColors,
  darkTheme,
  lightTheme,
} from "../../../theme/tokens";

interface EmptyStateCardProps {
  icon?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  /** Optional icon in the CTA; none by default. */
  actionIcon?: string;
  onAction?: () => void | Promise<void>;
  showAction?: boolean;
  testID?: string;
}

/**
 * EmptyStateCard - Displays empty state message when no data is available
 *
 * Features:
 * - Customizable icon, title, and subtitle on a glass surface
 * - Optional filled call-to-action button
 * - Theme-aware styling
 * - Clean, user-friendly presentation
 *
 * Usage:
 * ```tsx
 * {filteredCountries.length === 0 && (
 *   <EmptyStateCard
 *     icon="map-search-outline"
 *     title="No Countries Found"
 *     subtitle="Try adjusting your search or filter"
 *     actionLabel="Clear Filters"
 *     onAction={() => handleClearFilters()}
 *   />
 * )}
 * ```
 */
const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  icon = "inbox-outline",
  title,
  subtitle,
  actionLabel,
  actionIcon,
  onAction,
  showAction = true,
  testID = "empty-state-card",
}) => {
  const { theme } = useTheme();
  const colors = theme.colors;

  const handleActionPress = async () => {
    void triggerLightHaptic();

    if (onAction) {
      await onAction();
    }
  };

  const styles = theme.isDarkMode ? _darkStyles : _lightStyles;
  const shouldShowAction = actionLabel && onAction && showAction;

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.iconContainer} importantForAccessibility="no-hide-descendants">
        <MaterialCommunityIcons name={icon} size={40} color={colors.primary} />
      </View>

      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>

      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

      {shouldShowAction && (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleActionPress}
          activeOpacity={0.75}
          accessible
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          {actionIcon ? (
            <MaterialCommunityIcons
              name={actionIcon}
              size={16}
              color={colors.onFill}
              style={styles.actionIcon}
            />
          ) : null}
          <Text style={styles.actionButtonText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: spacing.xxl,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surfaceGlass,
      borderWidth: 1,
      borderColor: colors.border,
    },
    iconContainer: {
      width: 72,
      height: 72,
      borderRadius: radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primaryLight,
      marginBottom: spacing.md,
    },
    title: {
      ...typography.displaySm,
      color: colors.text,
      textAlign: "center",
      marginBottom: spacing.sm,
    },
    subtitle: {
      ...typography.bodyMd,
      color: colors.textSubtle,
      textAlign: "center",
      marginBottom: spacing.lg,
      maxWidth: 300,
    },
    actionButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: commonTokens.touchTarget.minimum,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.primaryFill,
    },
    actionIcon: {
      marginRight: spacing.xs,
    },
    actionButtonText: {
      ...typography.button,
      textAlign: "center",
      flexShrink: 1,
      color: colors.onFill,
    },
  });
}

// Pre-compute style sheets once per theme to avoid StyleSheet.create on every render
const _darkStyles = createStyles(darkTheme.colors);
const _lightStyles = createStyles(lightTheme.colors);

export default EmptyStateCard;
