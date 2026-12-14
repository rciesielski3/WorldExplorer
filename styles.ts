import { StyleSheet } from "react-native";
import { commonTokens } from "./theme/tokens";

interface Theme {
  isDarkMode: boolean;
  colors: {
    text: string;
    button: string;
    buttonText: string;
    card: string;
    border: string;
    onAccent: string;
    shadow: string;
    textMuted: string;
    successStrong: string;
    errorStrong: string;
    info: string;
    countryAction: string;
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
    containerButtons: {
      padding: 16,
      justifyContent: "center",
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
    innerContainer: {
      alignItems: "center",
      justifyContent: "center",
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
    mapContainer: {
      flex: 1,
      padding: 5,
      backgroundColor: "rgba(189, 189, 189, 0.43)",
    },
    mapContent: {
      flex: 1,
      padding: 16,
      paddingTop: 18,
      backgroundColor: theme.isDarkMode ? "rgba(11, 11, 22, 0.78)" : "rgba(248, 250, 252, 0.82)",
    },
    mapHeaderRow: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
      paddingRight: 12,
      marginBottom: 4,
    },
    mapShell: {
      flex: 1,
      minHeight: 360,
      borderRadius: 8,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
      position: "relative",
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.14,
      shadowRadius: 7,
      elevation: 4,
    },
    mapView: {
      flex: 1,
    },
    mapControls: {
      position: "absolute",
      right: 10,
      top: 10,
      gap: 8,
    },
    mapControlButton: {
      width: 38,
      height: 38,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.13,
      shadowRadius: 4,
      elevation: 3,
    },
    mapPin: {
      alignItems: "center",
      justifyContent: "center",
    },
    mapTooltip: {
      minWidth: 164,
      maxWidth: 220,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
    },
    mapTooltipFlag: {
      width: 34,
      height: 22,
      borderRadius: 4,
      backgroundColor: "rgba(120, 120, 120, 0.18)",
    },
    mapTooltipText: {
      flex: 1,
    },
    mapTooltipName: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 13,
    },
    mapTooltipMeta: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 11,
      marginTop: 2,
      opacity: 0.74,
    },
    mapLegend: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
    },
    mapLegendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    mapLegendDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    mapLegendDotOutline: {
      backgroundColor: "transparent",
      borderWidth: 1,
      borderColor: theme.colors.text,
    },
    mapLegendText: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 12,
      opacity: 0.78,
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
    searchBox: {
      fontSize: 16,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      paddingVertical: 10,
      paddingHorizontal: 8,
      flex: 1,
      color: theme.colors.text,
      backgroundColor: "transparent",
    },
    exploreHeaderRow: {
      marginBottom: 4,
    },
    exploreSearchContainer: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 8,
      marginBottom: 12,
      backgroundColor: theme.colors.card,
    },
    exploreSearchInput: {
      flex: 1,
      minHeight: 48,
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 15,
      paddingVertical: 0,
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
    flagCountryDetails: {
      width: "100%",
      height: 150,
      marginBottom: 16,
      borderRadius: 8,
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
    countryHeroCard: {
      width: "100%",
      height: 170,
      borderRadius: 8,
      overflow: "hidden",
      backgroundColor: theme.colors.card,
      marginBottom: 16,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.14,
      shadowRadius: 7,
      elevation: 4,
    },
    countryHeroFlag: {
      width: "100%",
      height: "100%",
    },
    countryHeroOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0, 0, 0, 0.28)",
    },
    countryHeroText: {
      position: "absolute",
      left: 16,
      right: 16,
      bottom: 14,
    },
    countryHeroName: {
      color: theme.colors.onAccent,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 28,
      textShadowColor: "rgba(0, 0, 0, 0.45)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 4,
    },
    countryHeroRegion: {
      color: theme.colors.onAccent,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 15,
      marginTop: 4,
      opacity: 0.92,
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
      flexGrow: 1,
      // Four fit on one row at 320 dp; longer labels and large fonts still wrap.
      flexBasis: 60,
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
    noFactsText: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 14,
      opacity: 0.72,
      textAlign: "center",
      paddingVertical: 24,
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
    countryHeroSection: {
      marginBottom: 16,
    },
    countryHeaderCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 14,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginTop: -8,
      marginHorizontal: 0,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.12,
      shadowRadius: 6,
      elevation: 3,
    },
    countryHeaderName: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 18,
      marginBottom: 4,
    },
    countryHeaderCapital: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 13,
      opacity: 0.74,
    },
    countryRegionBadge: {
      backgroundColor: theme.colors.button,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    countryRegionBadgeText: {
      color: theme.colors.buttonText,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 12,
    },
    countryInfoSection: {
      gap: 10,
      marginBottom: 14,
    },
    countryInfoCard: {
      padding: 14,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    countryInfoCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 8,
    },
    countryInfoCardIcon: {
      marginRight: 4,
    },
    countryInfoCardTitle: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 12,
      textTransform: "uppercase",
      opacity: 0.74,
    },
    countryInfoCardValue: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 16,
      marginTop: 4,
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
    detailsCountryDetails: {
      padding: 16,
      width: "100%",
      backgroundColor: theme.colors.card,
      borderRadius: 8,
      marginBottom: 16,
    },
    buttonContainerCountryDetails: {
      marginTop: 16,
      alignItems: "center",
      backgroundColor: theme.colors.countryAction,
      padding: 12,
      borderRadius: 8,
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
    countryCardMeta: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 13,
      marginTop: 3,
      opacity: 0.72,
    },
    skeletonRow: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: 10,
      opacity: 0.78,
    },
    skeletonFlag: {
      width: 48,
      height: 32,
      borderRadius: 4,
      marginRight: 12,
      backgroundColor: "rgba(140, 140, 140, 0.28)",
    },
    skeletonTextColumn: {
      flex: 1,
      gap: 8,
    },
    skeletonTitleLine: {
      width: "58%",
      height: 14,
      borderRadius: 4,
      backgroundColor: "rgba(140, 140, 140, 0.28)",
    },
    skeletonMetaLine: {
      width: "78%",
      height: 11,
      borderRadius: 4,
      backgroundColor: "rgba(140, 140, 140, 0.2)",
    },
    emptyStateText: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 15,
      textAlign: "center",
      marginTop: 24,
      opacity: 0.8,
    },
    countryName: {
      fontSize: 18,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      color: theme.colors.text,
    },
    capitalText: {
      fontSize: 14,
      color: theme.colors.textMuted,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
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
    correctOption: {
      backgroundColor: theme.colors.successStrong,
    },
    incorrectOption: {
      backgroundColor: theme.colors.errorStrong,
    },
    quizFeedbackCard: {
      padding: 16,
      borderRadius: 8,
      backgroundColor: theme.colors.card,
      marginBottom: 16,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    quizFeedbackTitle: {
      fontSize: 20,
      color: theme.colors.text,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      marginBottom: 8,
    },
    quizFeedbackText: {
      fontSize: 16,
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      marginBottom: 8,
    },
    buttonText: {
      ...commonTokens.typography.button,
      color: theme.colors.onFill,
      textAlign: "center",
      flexShrink: 1,
    },
    settingItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
      padding: 12,
      backgroundColor: theme.colors.card,
      borderRadius: 8,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    settingItemColumn: {
      marginBottom: 16,
      padding: 12,
      backgroundColor: theme.colors.card,
      borderRadius: 8,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    settingDescription: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 14,
      marginTop: 8,
    },
    settingMetaText: {
      color: theme.colors.text,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      fontSize: 13,
      marginTop: 10,
      opacity: 0.8,
    },
    settingError: {
      color: theme.colors.errorStrong,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 13,
      marginTop: 8,
    },
    settingLoader: {
      alignSelf: "flex-start",
      marginTop: 12,
    },
    settingActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 12,
    },
    settingActionButton: {
      backgroundColor: theme.colors.button,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    settingActionButtonSecondary: {
      backgroundColor: theme.colors.info,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    settingActionButtonDisabled: {
      opacity: 0.5,
    },
    settingActionText: {
      color: theme.colors.buttonText,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      fontSize: 14,
    },
    settingLinkText: {
      color: theme.colors.info,
      textDecorationLine: "underline",
    },
    picker: {
      width: 150,
      backgroundColor: theme.colors.card,
      borderRadius: 8,
      color: theme.colors.buttonText,
    },
    loaderContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 20,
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
