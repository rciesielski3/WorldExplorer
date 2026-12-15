import { StyleSheet } from "react-native";
import { commonTokens } from "./theme/tokens";

interface Theme {
  isDarkMode: boolean;
  colors: {
    text: string;
    card: string;
    border: string;
    onAccent: string;
    shadow: string;
    textMuted: string;
    successStrong: string;
    errorStrong: string;
    info: string;
    primaryFill: string;
    onFill: string;
    surfaceVariant: string;
    borderStrong: string;
  };
}

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    // Root wrapper for screens using <ScreenBackground />: transparent so
    // the background layer (mounted as the first sibling) shows through.
    screenRoot: {
      flex: 1,
    },
    container: {
      flex: 1,
      backgroundColor: "rgba(189, 189, 189, 0.43)",
      justifyContent: "center",
    },
    homeScroll: {
      // Background is provided by <ScreenBackground gradient="home" />
      // rendered behind this ScrollView; kept transparent here so the
      // scrim + gradient tint remain visible underneath.
      flex: 1,
    },
    homeScrollContent: {
      padding: 16,
      paddingTop: commonTokens.spacing.sm,
      paddingBottom: 32,
    },
    homeTitle: {
      fontSize: 28,
      lineHeight: 34,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      color: theme.colors.text,
      textAlign: "center",
      marginTop: 8,
    },

    containerScrollView: {
      // Background is provided by <ScreenBackground gradient="explore" />
      // rendered behind this ScrollView.
      padding: 16,
      flex: 1,
    },
    containerContent: {
      // Background is provided by <ScreenBackground gradient="explore" />
      // rendered behind this View.
      padding: 16,
      flex: 1,
      justifyContent: "flex-start",
    },
    mapView: {
      flex: 1,
    },
    mapPin: {
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: 28,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      color: theme.colors.text,
      marginBottom: 20,
    },
    subtitle: {
      fontSize: 20,
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
    },
    card: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.colors.border,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    regionFilterRow: {
      // A horizontal ScrollView defaults to flexGrow/flexShrink 1 and clips
      // its content when squeezed, so pin the row to its content height.
      flexGrow: 0,
      flexShrink: 0,
      marginTop: 16,
      marginBottom: 16,
    },
    regionFilterContent: {
      gap: 8,
      paddingLeft: 8,
      paddingRight: 8,
    },
    regionFilterChip: {
      minHeight: commonTokens.touchTarget.minimum,
      minWidth: commonTokens.touchTarget.minimum,
      paddingHorizontal: 14,
      paddingVertical: commonTokens.spacing.xs,
      borderRadius: commonTokens.borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
      alignItems: "center",
      justifyContent: "center",
    },
    regionFilterChipActive: {
      backgroundColor: theme.colors.primaryFill,
      borderColor: theme.colors.primaryFill,
    },
    // The sliding indicator provides the fill; the chip only matches its border.
    regionFilterChipSelected: {
      backgroundColor: "transparent",
      borderColor: theme.colors.primaryFill,
    },
    regionFilterIndicator: {
      position: "absolute",
      left: 0,
      borderRadius: commonTokens.borderRadius.md,
      backgroundColor: theme.colors.primaryFill,
    },
    exploreResultCount: {
      ...commonTokens.typography.bodyMd,
      color: theme.colors.text,
      marginBottom: commonTokens.spacing.sm,
    },
    regionFilterChipText: {
      ...commonTokens.typography.buttonSmall,
      color: theme.colors.text,
    },
    regionFilterChipTextActive: {
      color: theme.colors.onFill,
    },
    flag: {
      width: 62,
      height: 40,
      marginRight: 12,
      borderRadius: 4,
    },
    countryDetailsContent: {
      paddingBottom: 24,
    },
    countryBackRow: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
      paddingRight: 12,
      marginBottom: 8,
    },
    // A pill-shaped switcher, so the tabs do not read as more information boxes.
    countryTabRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: commonTokens.spacing.xs,
      padding: commonTokens.spacing.xs,
      marginBottom: 14,
      borderRadius: commonTokens.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.borderStrong,
      backgroundColor: theme.colors.surfaceVariant,
    },
    countryTab: {
      // Sized by the label, so a long one moves to a second row instead of breaking.
      flexGrow: 1,
      flexBasis: "auto",
      paddingHorizontal: commonTokens.spacing.sm,
      minHeight: commonTokens.touchTarget.minimum,
      borderRadius: commonTokens.borderRadius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    countryTabActive: {
      backgroundColor: theme.colors.primaryFill,
      elevation: 2,
    },
    countryTabText: {
      ...commonTokens.typography.buttonSmall,
      color: theme.colors.text,
    },
    countryTabTextActive: {
      color: theme.colors.onFill,
    },
    countryStatLabel: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 12,
      opacity: 0.72,
      textTransform: "uppercase",
    },
    countryStatValue: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 16,
      marginTop: 8,
    },
    tabContent: {
      marginBottom: 14,
    },
    factItem: {
      padding: 14,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: 10,
    },
    factText: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 14,
      lineHeight: 20,
    },
    countryMiniMapCard: {
      height: 230,
      borderRadius: 8,
      overflow: "hidden",
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: 14,
    },
    countryMiniMap: {
      flex: 1,
    },
    countryCtaContent: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      flexShrink: 1,
    },
    // Enhanced CountryDetailsScreen styles for Material Design 3
    countryTopBar: {
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 8,
      marginBottom: 16,
    },
    countryTopBarButton: {
      padding: 8,
      borderRadius: 8,
      minWidth: commonTokens.touchTarget.minimum,
      minHeight: commonTokens.touchTarget.minimum,
      alignItems: "center",
      justifyContent: "center",
    },
    countryTopBarSpacer: {
      flex: 1,
    },
    countryCtaSection: {
      flexDirection: "row",
      gap: commonTokens.spacing.sm,
      marginTop: 8,
    },
    countryQuizButton: {
      backgroundColor: theme.colors.primaryFill,
    },
    countryMapButton: {
      backgroundColor: theme.colors.primaryFill,
    },
    cardContent: {
      flex: 1,
    },
    countryCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: 10,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 4,
      elevation: 2,
    },
    countryCardFlag: {
      width: 48,
      height: 32,
      borderRadius: 4,
      marginRight: 12,
      backgroundColor: "rgba(120, 120, 120, 0.18)",
    },
    countryName: {
      fontSize: 18,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      color: theme.colors.text,
    },
    countryMetaText: {
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      opacity: 0.72,
      marginTop: 3,
    },
    button: {
      backgroundColor: theme.colors.primaryFill,
      padding: 20,
      borderRadius: 8,
      alignItems: "center",
      marginBottom: 12,
    },
    buttonText: {
      ...commonTokens.typography.button,
      color: theme.colors.onFill,
      textAlign: "center",
      flexShrink: 1,
    },
    exploreListContent: {
      paddingBottom: 160,
      marginBottom: commonTokens.spacing.xl,
    },
    exploreEmptyState: {
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
    },
  });
