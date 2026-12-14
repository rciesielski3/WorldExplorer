import React from "react";
import {
  FlatList,
  I18nManager,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { StackScreenProps } from "@react-navigation/stack";

import { useTheme } from "../context/ThemeContext";
import { getStyles } from "../styles";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { ContentContainer } from "../src/components/ContentContainer";
import { useFavorites } from "../context/FavoritesContext";
import { useMotion } from "../hooks/useMotion";
import { useNavBarInset } from "../hooks/useNavBarInset";
import AdBanner from "../src/components/AdBanner";
import { SearchBar } from "../src/components/ui/SearchBar";
import { CountryCard, COUNTRY_CARD_MIN_HEIGHT } from "../src/components/ui/CountryCard";
import EmptyStateCard from "../src/components/ui/EmptyStateCard";
import { Skeleton } from "../src/components/ui/Skeleton";
import { BackButton, goBackOrHome } from "../src/components/ui/BackButton";
import { fetchCountries, getSearchableCountryText, type Country } from "../utils/countries";
import { normalizeSearchText } from "../utils/normalize";
import { logger } from "../utils/logger";
import { commonTokens, motion } from "../theme/tokens";
import type { RootStackParamList } from "../types/navigation";

type ExploreScreenProps = StackScreenProps<RootStackParamList, "Explore">;

interface RegionFilter {
  key: string;
  labelKey: string;
  value: string | null;
}

const REGION_FILTERS: RegionFilter[] = [
  { key: "all", labelKey: "allCountries", value: null },
  { key: "europe", labelKey: "regionEurope", value: "Europe" },
  { key: "asia", labelKey: "regionAsia", value: "Asia" },
  { key: "americas", labelKey: "regionAmericas", value: "Americas" },
  { key: "africa", labelKey: "regionAfrica", value: "Africa" },
  { key: "oceania", labelKey: "regionOceania", value: "Oceania" },
];

// Search and region chips stay pinned above the list unless the window is too
// short to hold them, e.g. a phone in landscape. Larger text needs more height.
const PINNED_MIN_WINDOW_HEIGHT = 600;
const PINNED_EXTRA_HEIGHT_PER_FONT_SCALE = 300;

const COLUMNS = 2;
const SKELETON_CARDS = 6;

interface ChipLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface RegionChipsProps {
  selectedRegion: string | null;
  onSelect: (region: string | null) => void;
  styles: ReturnType<typeof getStyles>;
}

/**
 * Region chips with a sliding active indicator. Chip geometry comes from
 * onLayout (no hardcoded widths); the first measurement snaps, later changes
 * of the selection spring unless motion is reduced.
 */
const RegionChips: React.FC<RegionChipsProps> = ({ selectedRegion, onSelect, styles }) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const [layouts, setLayouts] = React.useState<Record<string, ChipLayout>>({});
  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const placedFor = React.useRef<string | null>(null);
  const [placed, setPlaced] = React.useState(false);

  const scrollRef = React.useRef<ScrollView>(null);

  const activeKey = (REGION_FILTERS.find((f) => f.value === selectedRegion) ?? REGION_FILTERS[0])
    .key;
  const target = layouts[activeKey];

  React.useLayoutEffect(() => {
    if (!target) return;
    // Snap on the first measurement, when only the chip's own size changed
    // (rotation, font scale) and under reduced motion; slide otherwise.
    if (placedFor.current === null || placedFor.current === activeKey || reduced) {
      indicatorX.value = target.x;
      indicatorWidth.value = target.width;
    } else {
      indicatorX.value = withSpring(target.x, motion.spring.soft);
      indicatorWidth.value = withSpring(target.width, motion.spring.soft);
    }
    placedFor.current = activeKey;
    setPlaced(true);
    scrollRef.current?.scrollTo?.({
      x: Math.max(target.x - commonTokens.spacing.xl, 0),
      animated: !reduced,
    });
  }, [activeKey, target, reduced, indicatorX, indicatorWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: indicatorWidth.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleLayout = (key: string) => (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    setLayouts((prev) => {
      const old = prev[key];
      if (old && old.x === x && old.y === y && old.width === width && old.height === height) {
        return prev;
      }
      return { ...prev, [key]: { x, y, width, height } };
    });
  };

  return (
    <ScrollView
      ref={scrollRef}
      testID="region-filter-row"
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.regionFilterRow}
      contentContainerStyle={styles.regionFilterContent}
    >
      {/* Always mounted, hidden until measured: a view mounted after the shared
          values were set would keep the initial animated width of 0. */}
      <Animated.View
        testID="region-indicator"
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          styles.regionFilterIndicator,
          { top: target?.y ?? 0, height: target?.height ?? 0, opacity: target && placed ? 1 : 0 },
          // `target.x` is measured from the physical left, while RN swaps
          // `left` and `right` in RTL: there the left edge is named `right`.
          I18nManager.isRTL && { left: undefined, right: 0 },
          indicatorStyle,
        ]}
      />
      {REGION_FILTERS.map((filter) => {
        const isActive = activeKey === filter.key;

        return (
          <TouchableOpacity
            key={filter.key}
            testID={`region-chip-${filter.key}`}
            onLayout={handleLayout(filter.key)}
            style={[
              styles.regionFilterChip,
              // Until the indicator is measured the chip paints its own fill
              isActive &&
                (target && placed
                  ? styles.regionFilterChipSelected
                  : styles.regionFilterChipActive),
            ]}
            onPress={() => onSelect(filter.value)}
            accessibilityRole="button"
            accessibilityLabel={t(filter.labelKey)}
            accessibilityState={{ selected: isActive }}
            activeOpacity={0.78}
          >
            <Text
              style={[styles.regionFilterChipText, isActive && styles.regionFilterChipTextActive]}
            >
              {t(filter.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}
      <View style={{ width: theme.spacing.xs }} />
    </ScrollView>
  );
};

const SkeletonGrid: React.FC = () => (
  <View testID="explore-skeleton" style={{ flexDirection: "row", flexWrap: "wrap" }}>
    {Array.from({ length: SKELETON_CARDS }).map((_, index) => (
      <View key={index} style={{ width: "50%", padding: commonTokens.spacing.xs }}>
        <Skeleton height={COUNTRY_CARD_MIN_HEIGHT} />
      </View>
    ))}
  </View>
);

const ExploreScreen: React.FC<ExploreScreenProps> = ({ navigation, route }) => {
  const [countries, setCountries] = React.useState<Country[]>([]);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [selectedRegion, setSelectedRegion] = React.useState<string | null>(
    route.params?.region ?? null,
  );
  const [loading, setLoading] = React.useState<boolean>(true);
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const navBarInset = useNavBarInset();
  const { height, fontScale } = useWindowDimensions();
  const { favorites, toggleFavorite } = useFavorites();
  const scrollsHeader =
    height <
    PINNED_MIN_WINDOW_HEIGHT + PINNED_EXTRA_HEIGHT_PER_FONT_SCALE * Math.max(fontScale - 1, 0);

  const { t } = useTranslation();
  const styles = getStyles(theme);

  React.useEffect(() => {
    fetchCountries()
      .then((countriesData: Country[]) => {
        setCountries(countriesData);
      })
      .catch((error: Error) => {
        logger.error("Error fetching countries", {
          context: "ExploreScreen",
          timestamp: new Date().toISOString(),
          metadata: { error: error?.message },
        });
      })
      .finally(() => setLoading(false));
  }, []);

  // Every request from Home brings a new params object, so the same continent
  // applies again after the chips were changed. A visit without one keeps the filter.
  React.useEffect(() => {
    if (!route.params?.region) return;
    setSelectedRegion(route.params.region);
    setSearchQuery("");
  }, [route.params]);

  const filteredCountries = React.useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());

    return countries.filter((country) => {
      const matchesRegion = !selectedRegion || country.region === selectedRegion;
      const searchableText = getSearchableCountryText(country);

      return matchesRegion && searchableText.includes(normalizedQuery);
    });
  }, [countries, searchQuery, selectedRegion]);

  // The provider recreates toggleFavorite on every render; a ref keeps the
  // card callbacks (and so the memoized cards) stable.
  const toggleFavoriteRef = React.useRef(toggleFavorite);
  toggleFavoriteRef.current = toggleFavorite;

  const handleOpen = React.useCallback(
    (country: Country) => navigation.navigate("CountryDetails", { country }),
    [navigation],
  );
  const handleCompare = React.useCallback(
    (country: Country) => navigation.navigate("Comparison", { initialCountries: [country] }),
    [navigation],
  );
  const handleToggleFavorite = React.useCallback((country: Country) => {
    void toggleFavoriteRef.current(country.code);
  }, []);
  const handleClearFilters = React.useCallback(() => {
    setSearchQuery("");
    setSelectedRegion(null);
  }, []);

  const renderItem = React.useCallback(
    ({ item, index }: { item: Country; index: number }): React.JSX.Element => (
      <CountryCard
        country={item}
        index={index}
        isFavorite={favorites.has(item.code)}
        onPress={handleOpen}
        onToggleFavorite={handleToggleFavorite}
        onCompare={handleCompare}
      />
    ),
    [favorites, handleOpen, handleToggleFavorite, handleCompare],
  );

  // An element (not a component) so the search input keeps its text and focus
  // across re-renders, both pinned and as the list header.
  const header = (
    <>
      <View style={styles.exploreHeaderCard}>
        <Text style={styles.exploreTitle} accessibilityRole="header">
          {t("exploreCountries")}
        </Text>
        <SearchBar
          onSearch={setSearchQuery}
          initialValue={searchQuery}
          value={searchQuery}
          placeholder={t("searchCountryCapital")}
          style={styles.searchInputWrap}
        />
      </View>

      <RegionChips selectedRegion={selectedRegion} onSelect={setSelectedRegion} styles={styles} />

      {!loading && (
        <Text
          testID="explore-result-count"
          accessibilityLiveRegion="polite"
          style={styles.exploreResultCount}
        >
          {t("exploreResultCount", { count: filteredCountries.length })}
        </Text>
      )}
    </>
  );

  return (
    <View style={[styles.screenRoot, { paddingTop: insets.top, paddingBottom: navBarInset }]}>
      <ScreenBackground gradient="explore" />
      <ContentContainer>
        <View style={styles.containerContent}>
          <BackButton onPress={() => goBackOrHome(navigation)} />
          {!scrollsHeader && header}
          <FlatList
            testID="explore-list"
            data={loading ? [] : filteredCountries}
            renderItem={renderItem}
            keyExtractor={(item) => item.code3}
            // Card height grows with the font scale, so there is no getItemLayout.
            numColumns={COLUMNS}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={scrollsHeader ? header : null}
            // Clipping can drop a focused text input inside the list on Android
            removeClippedSubviews={scrollsHeader ? false : undefined}
            ListEmptyComponent={
              loading ? (
                <SkeletonGrid />
              ) : (
                <EmptyStateCard
                  icon="map-search-outline"
                  title={t("exploreEmptyState")}
                  subtitle={t("exploreEmptyHint")}
                  actionLabel={t("clearFilters")}
                  onAction={handleClearFilters}
                />
              )
            }
            contentContainerStyle={styles.exploreListContent}
          />
        </View>
      </ContentContainer>
      <AdBanner />
    </View>
  );
};

export default ExploreScreen;
