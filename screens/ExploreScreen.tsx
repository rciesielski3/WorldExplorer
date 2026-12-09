import React from "react";
import {
  FlatList,
  Text,
  View,
  Image,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { StackScreenProps } from "@react-navigation/stack";

import { useTheme } from "../context/ThemeContext";
import { getStyles } from "../styles";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { ContentContainer } from "../src/components/ContentContainer";
import { useNavBarInset } from "../hooks/useNavBarInset";
import AdBanner from "../src/components/AdBanner";
import { commonTokens } from "../theme/tokens";
import { SearchBar } from "../src/components/ui/SearchBar";
import { BackButton, goBackOrHome } from "../src/components/ui/BackButton";
import {
  fetchCountries,
  getLocalizedCountryName,
  getSearchableCountryText,
  type Country,
} from "../utils/countries";
import { FLAG_ASSETS } from "../utils/flagAssets";
import { formatPopulation } from "../utils/formatters";
import { logger } from "../utils/logger";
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

const ExploreScreen: React.FC<ExploreScreenProps> = ({ navigation }) => {
  const [countries, setCountries] = React.useState<Country[]>([]);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [selectedRegion, setSelectedRegion] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const navBarInset = useNavBarInset();
  const { height, fontScale } = useWindowDimensions();
  const scrollsHeader =
    height <
    PINNED_MIN_WINDOW_HEIGHT + PINNED_EXTRA_HEIGHT_PER_FONT_SCALE * Math.max(fontScale - 1, 0);

  const { t, i18n } = useTranslation();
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

  const filteredCountries = React.useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return countries.filter((country) => {
      const matchesRegion = !selectedRegion || country.region === selectedRegion;
      const searchableText = getSearchableCountryText(country);

      return matchesRegion && searchableText.includes(normalizedQuery);
    });
  }, [countries, searchQuery, selectedRegion]);

  const renderSkeletonRows = (): React.JSX.Element => (
    <View testID="explore-skeleton">
      {Array.from({ length: 7 }).map((_, index) => (
        <View key={index} style={styles.skeletonRow}>
          <View style={styles.skeletonFlag} />
          <View style={styles.skeletonTextColumn}>
            <View style={styles.skeletonTitleLine} />
            <View style={styles.skeletonMetaLine} />
          </View>
        </View>
      ))}
    </View>
  );

  const renderItem = ({ item }: { item: Country }): React.JSX.Element => {
    const metadata = [item.capital, item.region, formatPopulation(item.population)].filter(Boolean);

    return (
      <TouchableOpacity
        onPress={() => navigation.navigate("CountryDetails", { country: item })}
        accessibilityRole="button"
        accessibilityLabel={`${getLocalizedCountryName(item, i18n.language)}, ${metadata.join(", ")}`}
        accessibilityHint={t("a11yViewCountryDetails", {
          name: getLocalizedCountryName(item, i18n.language),
        })}
        activeOpacity={0.78}
      >
        <View style={styles.countryCard}>
          <Image source={FLAG_ASSETS[item.flagPath]} style={styles.countryCardFlag} />
          <View style={styles.cardContent}>
            <Text style={styles.countryName}>{getLocalizedCountryName(item, i18n.language)}</Text>
            <Text style={styles.countryMetaText}>{metadata.join(" · ")}</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate("Comparison", { initialCountries: [item] })}
            testID={`compare-${item.code}`}
            accessibilityRole="button"
            accessibilityLabel={t("addToComparison", {
              country: getLocalizedCountryName(item, i18n.language),
            })}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.compareButton}
          >
            <MaterialCommunityIcons
              name="compare-horizontal"
              size={22}
              color={theme.colors.primary}
            />
          </TouchableOpacity>
          <MaterialCommunityIcons name="chevron-right" size={22} color={theme.colors.text} />
        </View>
      </TouchableOpacity>
    );
  };

  // An element (not a component) so the search input keeps its text and focus
  // across re-renders, both pinned and as the list header.
  const header = (
    <>
      <View style={styles.exploreHeaderCard}>
        <Text style={styles.title}>{t("exploreCountries")}</Text>
        <Text style={styles.subtitle2}>{t("homeHeroSubtitle")}</Text>
        <SearchBar
          onSearch={setSearchQuery}
          initialValue={searchQuery}
          placeholder={t("searchCountryCapital")}
          style={styles.searchInputWrap}
        />
      </View>

      <ScrollView
        testID="region-filter-row"
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.regionFilterRow}
        contentContainerStyle={styles.regionFilterContent}
      >
        {REGION_FILTERS.map((filter) => {
          const isActive = selectedRegion === filter.value;

          return (
            <TouchableOpacity
              key={filter.key}
              style={[styles.regionFilterChip, isActive && styles.regionFilterChipActive]}
              onPress={() => setSelectedRegion(filter.value)}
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
      </ScrollView>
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
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={scrollsHeader ? header : null}
            // Clipping can drop a focused text input inside the list on Android
            removeClippedSubviews={scrollsHeader ? false : undefined}
            ListEmptyComponent={
              loading ? (
                renderSkeletonRows()
              ) : (
                <View style={styles.exploreEmptyState}>
                  <MaterialCommunityIcons
                    name="map-search-outline"
                    size={32}
                    color={theme.colors.text}
                  />
                  <Text style={styles.settingDescription} numberOfLines={2} ellipsizeMode="tail">
                    {t("exploreEmptyState")}
                  </Text>
                </View>
              )
            }
            contentContainerStyle={styles.exploreListContent}
          />
        </View>
      </ContentContainer>
      <AdBanner bottomSpacing={commonTokens.navBar.adSpacer} />
    </View>
  );
};

export default ExploreScreen;
