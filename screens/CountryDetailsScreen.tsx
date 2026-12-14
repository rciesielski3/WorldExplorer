import React from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  FlatList,
} from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import MapView, { Marker } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { StackScreenProps } from "@react-navigation/stack";

import { useTheme } from "../context/ThemeContext";
import { useFavorites } from "../context/FavoritesContext";
import { useMotion } from "../hooks/useMotion";
import { useScreenActive } from "../hooks/useScreenActive";
import { getStyles } from "../styles";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { ContentContainer } from "../src/components/ContentContainer";
import AdBanner from "../src/components/AdBanner";
import EmptyStateCard from "../src/components/ui/EmptyStateCard";
import ErrorCard from "../src/components/ui/ErrorCard";
import { SkeletonList } from "../src/components/ui/SkeletonList";
import { Card } from "../src/components/ui/Card";
import { FactTile } from "../src/components/ui/FactTile";
import { PopulationBar } from "../src/components/ui/PopulationBar";
import { REGION_KEYS, getRegionGradient } from "../src/components/ui/region";
import { FLAG_ASSETS } from "../utils/flagAssets";
import { fetchHistoricalFacts } from "../utils/historicalFacts";
import { createApiError } from "../types/errors";
import { getDidYouKnow } from "../utils/didYouKnow";
import { formatNumber, formatCurrencies, formatLanguages } from "../utils/formatters";
import {
  getLocalizedCountryName,
  getLocalizedOfficialName,
  type Country,
} from "../utils/countries";
import { WORLD_POPULATION, getWorldShare } from "../utils/worldPopulation";
import { commonTokens } from "../theme/tokens";
import type { RootStackParamList } from "../types/navigation";

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface Stat {
  label: string;
  value: string;
}

interface DetailTab {
  key: string;
  labelKey: string;
}

type CountryDetailsScreenProps = StackScreenProps<RootStackParamList, "CountryDetails">;

const DETAIL_TABS: DetailTab[] = [
  { key: "info", labelKey: "countryInfo" },
  { key: "stats", labelKey: "countryStats" },
  { key: "map", labelKey: "countryMap" },
  { key: "facts", labelKey: "historicalFacts" },
];

const getCoordinates = (country: Country | undefined): Coordinates => ({
  latitude: country?.lat ?? 0,
  longitude: country?.lng ?? 0,
});

const FLAG_WIDTH = 96;
const FLAG_HEIGHT = 72;
const FLAG_FLOAT_RISE = -6;
const FLAG_FLOAT_HALF_PERIOD_MS = 2500;

interface CountryHeaderProps {
  country: Country;
  name: string;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

/**
 * Gradient header: same region gradient and scrim as CountryCard, so white
 * text keeps its contrast. The flag floats while the screen is active and
 * motion is not reduced; nothing else on the screen loops.
 */
function CountryHeader({ country, name, isFavorite, onToggleFavorite }: CountryHeaderProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { reduced, entering } = useMotion();
  const active = useScreenActive();
  const float = useSharedValue(0);
  const animate = !reduced && active;

  React.useEffect(() => {
    float.value = 0;
    if (!animate) return;
    float.value = withRepeat(
      withTiming(FLAG_FLOAT_RISE, {
        duration: FLAG_FLOAT_HALF_PERIOD_MS,
        easing: Easing.bezier(0.45, 0, 0.55, 1),
      }),
      -1,
      true,
    );
    return () => cancelAnimation(float);
  }, [animate, float]);

  const flagStyle = useAnimatedStyle(() => ({ transform: [{ translateY: float.value }] }));

  const { colors, hero } = theme;
  const gradient = getRegionGradient(theme, country.region);
  const regionKey = country.region ? REGION_KEYS[country.region] : undefined;
  const region = regionKey ? t(regionKey) : country.region;
  const subtitle = [getLocalizedOfficialName(country, i18n.language), country.capital]
    .filter((part): part is string => Boolean(part) && part !== name)
    .join(" · ");

  return (
    <Animated.View entering={entering(0)} testID="country-header" style={headerStyles.container}>
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        testID="country-header-scrim"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: hero.scrim }]}
      />
      <View style={headerStyles.topRow}>
        {region ? (
          <View style={[headerStyles.pill, { borderColor: colors.onAccent }]}>
            <Text style={[headerStyles.pillText, { color: colors.onAccent }]}>{region}</Text>
          </View>
        ) : (
          <View />
        )}
        <TouchableOpacity
          onPress={onToggleFavorite}
          activeOpacity={0.6}
          style={headerStyles.heart}
          testID="favorite-btn"
          accessibilityRole="button"
          accessibilityLabel={isFavorite ? t("removeFromFavorites") : t("addToFavorites")}
        >
          <MaterialCommunityIcons
            name={isFavorite ? "heart" : "heart-outline"}
            size={26}
            color={colors.onAccent}
          />
        </TouchableOpacity>
      </View>
      <Animated.View testID="country-header-flag" style={[headerStyles.flagWrap, flagStyle]}>
        <Image
          source={FLAG_ASSETS[country.flagPath]}
          style={headerStyles.flag}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>
      <Text testID="country-header-name" style={[headerStyles.name, { color: colors.onAccent }]}>
        {name}
      </Text>
      {subtitle ? (
        <Text style={[headerStyles.subtitle, { color: colors.onAccent }]}>{subtitle}</Text>
      ) : null}
    </Animated.View>
  );
}

const headerStyles = StyleSheet.create({
  container: {
    borderRadius: commonTokens.borderRadius.xl,
    overflow: "hidden",
    padding: commonTokens.spacing.md,
    marginBottom: commonTokens.spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: commonTokens.spacing.sm,
  },
  pill: {
    flexShrink: 1,
    borderWidth: 1,
    borderRadius: commonTokens.borderRadius.full,
    paddingHorizontal: commonTokens.spacing.sm,
    paddingVertical: commonTokens.spacing.xs,
  },
  pillText: { ...commonTokens.typography.titleMd },
  heart: {
    minWidth: commonTokens.touchTarget.minimum,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
  },
  flagWrap: { alignSelf: "flex-start", marginTop: commonTokens.spacing.xs },
  flag: { width: FLAG_WIDTH, height: FLAG_HEIGHT, borderRadius: commonTokens.borderRadius.sm },
  name: { ...commonTokens.typography.display, marginTop: commonTokens.spacing.sm },
  subtitle: { ...commonTokens.typography.bodyLg, marginTop: commonTokens.spacing.xs },
});

const detailStyles = StyleSheet.create({
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: commonTokens.spacing.sm,
  },
  hidden: { display: "none" },
  block: { marginTop: commonTokens.spacing.sm },
  didYouKnowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: commonTokens.spacing.xs,
  },
  didYouKnowTitle: { ...commonTokens.typography.titleMd },
  didYouKnowText: { ...commonTokens.typography.bodyMd, marginTop: commonTokens.spacing.xs },
  compareButton: {
    borderWidth: 1,
    marginBottom: 0,
  },
});

const CountryDetailsScreen: React.FC<CountryDetailsScreenProps> = ({ route, navigation }) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const styles = getStyles(theme);
  const [activeTab, setActiveTab] = React.useState<string>("info");
  const { isFavorited, toggleFavorite } = useFavorites();
  const [facts, setFacts] = React.useState<string[]>([]);
  const [factsLoading, setFactsLoading] = React.useState(false);
  const [factsFailed, setFactsFailed] = React.useState(false);
  const [factsAttempt, setFactsAttempt] = React.useState(0);

  const { country, fromDailyChallenge } = route.params;
  const coordinates = getCoordinates(country);

  React.useEffect(() => {
    let isMounted = true;
    setFacts([]);
    setFactsFailed(false);
    setFactsLoading(true);
    fetchHistoricalFacts(country.code)
      .then((f) => {
        if (isMounted) setFacts(f);
      })
      .catch(() => {
        if (isMounted) setFactsFailed(true);
      })
      .finally(() => {
        if (isMounted) setFactsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [country.code, factsAttempt]);

  const retryFacts = React.useCallback(() => setFactsAttempt((n) => n + 1), []);
  // The message is localized here: the default ApiError texts are English only.
  const factsError = React.useMemo(() => createApiError("NETWORK", t("errorGeneric")), [t]);

  const countryName = getLocalizedCountryName(country, i18n.language);
  const capital = country.capital ?? t("noData");
  const currencies = formatCurrencies(country.currencies);
  const languages = formatLanguages(country.languages);
  // The bundled facts are English only: hide them rather than under a localized title.
  const didYouKnow = i18n.language.startsWith("en") ? getDidYouKnow(country.code) : null;
  const showPopulation = getWorldShare(country.population, WORLD_POPULATION) !== null;
  const favorite = isFavorited(country.code);

  const extendedStats: Stat[] = [
    { label: t("region"), value: country.region ?? t("noData") },
    { label: t("subregion"), value: country.subregion ?? t("noData") },
    {
      label: t("area"),
      value: country.area ? `${formatNumber(country.area)} km²` : t("noData"),
    },
    {
      label: t("timezones"),
      value: country.timezones?.join(", ") ?? t("noData"),
    },
    {
      label: t("borders"),
      value: country.borders?.join(", ") ?? t("noData"),
    },
  ];

  const handleShowOnMap = (): void => {
    navigation.navigate("Map", {
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      countryName,
      country,
    });
  };

  const renderStatGrid = (items: Stat[]): React.JSX.Element => (
    <View style={styles.countryStatGridContainer}>
      <View style={styles.countryStatGrid}>
        {items.map((item) => (
          <View key={item.label} style={styles.countryStatCard}>
            <View style={styles.countryStatCardContent}>
              <Text style={styles.countryStatLabel}>{item.label}</Text>
              <Text style={styles.countryStatValue}>{item.value}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const handleNavigateToSettings = (): void => {
    navigation.navigate("Settings");
  };

  const handleCompare = (): void => {
    navigation.navigate("Comparison", { initialCountries: [country] });
  };

  const handleToggleFavorite = (): void => {
    void toggleFavorite(country.code);
  };

  const handleNavigateToQuiz = (): void => {
    navigation.navigate("Quiz", fromDailyChallenge ? { countryQuiz: country.code } : { country });
  };

  return (
    <View style={[styles.screenRoot, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScreenBackground gradient="explore" />
      <ContentContainer>
        <ScrollView
          style={styles.containerScrollView}
          contentContainerStyle={styles.countryDetailsContent}
        >
          <View style={[styles.countryBackRow, styles.countryTopBar]}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel={t("a11yGoBack")}
              activeOpacity={0.6}
              style={styles.countryTopBarButton}
            >
              <MaterialCommunityIcons name="arrow-left" size={24} color={theme.colors.text} />
            </TouchableOpacity>
            <Text style={styles.countryBackText}>{t("back")}</Text>
            <View style={styles.countryTopBarSpacer} />
            <TouchableOpacity
              onPress={handleNavigateToSettings}
              accessibilityRole="button"
              accessibilityLabel={t("a11yOpenSettings")}
              activeOpacity={0.6}
              style={styles.countryTopBarButton}
            >
              <MaterialCommunityIcons name="cog" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <CountryHeader
            country={country}
            name={countryName}
            isFavorite={favorite}
            onToggleFavorite={handleToggleFavorite}
          />

          <View style={styles.countryTabRow}>
            {DETAIL_TABS.map((tab) => {
              const isActive = activeTab === tab.key;

              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.countryTab, isActive && styles.countryTabActive]}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityLabel={t(tab.labelKey)}
                  accessibilityState={{ selected: isActive }}
                  activeOpacity={0.78}
                >
                  <Text style={[styles.countryTabText, isActive && styles.countryTabTextActive]}>
                    {t(tab.labelKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Stays mounted (hidden) on other tabs so the population bar fills once per visit. */}
          <View testID="info-tab" style={activeTab === "info" ? undefined : detailStyles.hidden}>
            <View>
              <View style={detailStyles.tiles}>
                {country.capital ? (
                  <FactTile icon="bank" label={t("capital")} value={country.capital} />
                ) : null}
                {currencies ? (
                  <FactTile icon="cash" label={t("currency")} value={currencies} />
                ) : null}
                {languages ? (
                  <FactTile icon="translate" label={t("languages")} value={languages} />
                ) : null}
                {country.area ? (
                  <FactTile
                    icon="vector-square"
                    label={t("area")}
                    value={`${formatNumber(country.area)} km²`}
                  />
                ) : null}
              </View>
              {showPopulation ? (
                <View testID="population-block" style={detailStyles.block}>
                  <PopulationBar
                    population={country.population}
                    worldPopulation={WORLD_POPULATION}
                  />
                </View>
              ) : null}
              {didYouKnow ? (
                <View style={detailStyles.block}>
                  <Card
                    variant="glass"
                    testID="did-you-know"
                    accessibilityLabel={`${t("didYouKnow")} ${didYouKnow}`}
                  >
                    <View style={detailStyles.didYouKnowHeader}>
                      <MaterialCommunityIcons
                        name="lightbulb-on-outline"
                        size={16}
                        color={theme.colors.textSubtle}
                      />
                      <Text
                        style={[detailStyles.didYouKnowTitle, { color: theme.colors.textSubtle }]}
                      >
                        {t("didYouKnow")}
                      </Text>
                    </View>
                    <Text style={[detailStyles.didYouKnowText, { color: theme.colors.text }]}>
                      {didYouKnow}
                    </Text>
                  </Card>
                </View>
              ) : null}
            </View>
          </View>

          {activeTab === "stats" && renderStatGrid(extendedStats)}

          {activeTab === "map" && (
            <View style={styles.countryMiniMapCard}>
              <MapView
                style={styles.countryMiniMap}
                initialRegion={{
                  latitude: coordinates.latitude,
                  longitude: coordinates.longitude,
                  latitudeDelta: 20,
                  longitudeDelta: 20,
                }}
                scrollEnabled={false}
                zoomEnabled={false}
                pitchEnabled={false}
                rotateEnabled={false}
              >
                <Marker coordinate={coordinates} title={countryName} />
              </MapView>
            </View>
          )}

          {activeTab === "facts" && (
            <View style={styles.tabContent}>
              {factsLoading ? (
                <SkeletonList rows={3} rowHeight={48} testID="facts-skeleton" />
              ) : facts.length > 0 ? (
                <FlatList
                  data={facts}
                  renderItem={({ item, index }) => (
                    <View key={index} style={styles.factItem}>
                      <Text style={styles.factText}>{item}</Text>
                    </View>
                  )}
                  keyExtractor={(_, idx) => String(idx)}
                  scrollEnabled={false}
                />
              ) : factsFailed ? (
                <ErrorCard error={factsError} onRetry={retryFacts} />
              ) : (
                <EmptyStateCard icon="history" title={t("factsAvailableSoon")} />
              )}
            </View>
          )}

          <View style={styles.countryCtaSection}>
            <TouchableOpacity
              style={[styles.button, styles.countryQuizButton]}
              onPress={handleNavigateToQuiz}
              accessibilityRole="button"
              accessibilityLabel={t("testKnowledge")}
              activeOpacity={0.82}
            >
              <View style={styles.countryCtaContent}>
                <MaterialCommunityIcons name="brain" size={20} color={theme.colors.buttonText} />
                <Text style={styles.buttonText}>{t("testKnowledge") || "Test Your Knowledge"}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.countryMapButton]}
              onPress={handleShowOnMap}
              accessibilityRole="button"
              accessibilityLabel={t("showOnMap")}
              activeOpacity={0.82}
            >
              <View style={styles.countryCtaContent}>
                <MaterialCommunityIcons
                  name="map-marker"
                  size={20}
                  color={theme.colors.buttonText}
                />
                <Text style={styles.buttonText}>{t("showOnMap")}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              testID="compare-btn"
              style={[
                styles.button,
                detailStyles.compareButton,
                { backgroundColor: "transparent", borderColor: theme.colors.button },
              ]}
              onPress={handleCompare}
              accessibilityRole="button"
              accessibilityLabel={t("a11yCompareCountry", { name: countryName })}
              activeOpacity={0.82}
            >
              <View style={styles.countryCtaContent}>
                <MaterialCommunityIcons
                  name="compare-horizontal"
                  size={20}
                  color={theme.colors.text}
                />
                <Text style={[styles.buttonText, { color: theme.colors.text }]}>
                  {t("compareCountry")}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </ContentContainer>
      {/* No nav bar on this route, so the ad needs no spacer above it. */}
      <AdBanner bottomSpacing={0} />
    </View>
  );
};

export default CountryDetailsScreen;
