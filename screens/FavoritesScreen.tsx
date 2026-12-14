import React, { useMemo, useState } from "react";
import { View, FlatList, Text, TouchableOpacity, Image, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StackScreenProps } from "@react-navigation/stack";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useNavBarInset } from "../hooks/useNavBarInset";
import { useFavorites } from "../context/FavoritesContext";
import { useTheme } from "../context/ThemeContext";
import {
  countries,
  getLocalizedCountryName,
  getSearchableCountryText,
  type Country,
} from "../utils/countries";
import { FLAG_ASSETS } from "../utils/flagAssets";
import { normalizeSearchText } from "../utils/normalize";
import { SkeletonList } from "../src/components/ui/SkeletonList";
import { SearchBar } from "../src/components/ui/SearchBar";
import EmptyStateCard from "../src/components/ui/EmptyStateCard";
import { ContentContainer } from "../src/components/ContentContainer";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { BackButton, goBackOrHome } from "../src/components/ui/BackButton";
import { getStyles } from "../styles";
import { commonTokens } from "../theme/tokens";
import type { RootStackParamList } from "../types/navigation";

const FAVORITES_SKELETON_ROWS = 6;
const FAVORITES_SKELETON_ROW_HEIGHT = 72;

type FavoritesScreenProps = StackScreenProps<RootStackParamList, "Favorites">;

export const FavoritesScreen: React.FC<FavoritesScreenProps> = ({ navigation }) => {
  const { getFavorites, toggleFavorite, isLoading } = useFavorites();
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const styles = getStyles(theme);
  const [searchQuery, setSearchQuery] = useState("");
  const insets = useSafeAreaInsets();
  const navBarInset = useNavBarInset();
  // Same edges as the other tab screens: status bar above, floating bar below.
  const rootStyle = [localStyles.root, { paddingTop: insets.top, paddingBottom: navBarInset }];

  const favoriteCodes = getFavorites();

  const favoriteCountries = useMemo<Country[]>(() => {
    const codes = new Set(favoriteCodes);
    return countries.filter((c) => codes.has(c.code));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoriteCodes.join(",")]);

  const filteredCountries = useMemo(() => {
    const query = normalizeSearchText(searchQuery.trim());
    if (!query) return favoriteCountries;
    return favoriteCountries.filter((c) => getSearchableCountryText(c).includes(query));
  }, [favoriteCountries, searchQuery]);

  // Like the nav bar: return to an Explore already in the stack, do not push a second one.
  const openExplore = () => {
    const inStack = navigation.getState?.().routes.some((route) => route.name === "Explore");
    if (inStack) navigation.popTo("Explore");
    else navigation.navigate("Explore");
  };

  const renderCountryCard = ({ item }: { item: Country }) => (
    <TouchableOpacity
      style={[styles.countryCard, localStyles.favCard]}
      onPress={() => navigation.navigate("CountryDetails", { country: item })}
      accessibilityRole="button"
      accessibilityLabel={`${getLocalizedCountryName(item, i18n.language)}, ${item.capital}`}
      accessibilityHint={t("a11yViewCountryDetails", {
        name: getLocalizedCountryName(item, i18n.language),
      })}
      activeOpacity={0.78}
      testID={`favorite-card-${item.code}`}
    >
      <Image source={FLAG_ASSETS[item.flagPath]} style={styles.countryCardFlag} />
      <View style={styles.cardContent}>
        <Text style={styles.countryName}>{getLocalizedCountryName(item, i18n.language)}</Text>
        <Text style={styles.countryMetaText}>{item.capital}</Text>
      </View>
      <TouchableOpacity
        onPress={() => toggleFavorite(item.code)}
        testID={`unfavorite-${item.code}`}
        accessibilityRole="button"
        accessibilityLabel={t("a11yRemoveFavorite", {
          name: getLocalizedCountryName(item, i18n.language),
        })}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={localStyles.heartButton}
      >
        <MaterialCommunityIcons name="heart" size={24} color={theme.colors.error} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const header = (
    <View style={localStyles.backRow}>
      <BackButton onPress={() => goBackOrHome(navigation)} />
    </View>
  );

  if (isLoading) {
    return (
      <View style={rootStyle}>
        <ScreenBackground gradient="explore" />
        <ContentContainer>
          {header}
          <View style={localStyles.listContainer}>
            <SkeletonList
              rows={FAVORITES_SKELETON_ROWS}
              rowHeight={FAVORITES_SKELETON_ROW_HEIGHT}
              testID="favorites-skeleton"
            />
          </View>
        </ContentContainer>
      </View>
    );
  }

  if (favoriteCountries.length === 0) {
    return (
      <View style={rootStyle}>
        <ScreenBackground gradient="explore" />
        <ContentContainer>
          {header}
          <View style={localStyles.emptyContainer}>
            <EmptyStateCard
              icon="heart-outline"
              title={t("noFavorites")}
              subtitle={t("addFavoritesPrompt")}
              actionLabel={t("favoritesExploreCta")}
              onAction={openExplore}
            />
          </View>
        </ContentContainer>
      </View>
    );
  }

  return (
    <View style={rootStyle}>
      <ScreenBackground gradient="explore" />
      <ContentContainer>
        {header}
        <SearchBar
          onSearch={setSearchQuery}
          // The bar unmounts with an empty list, while the query keeps filtering.
          initialValue={searchQuery}
          placeholder={t("searchCountries")}
          style={localStyles.searchBar}
          filled
        />
        <FlatList
          data={filteredCountries}
          renderItem={renderCountryCard}
          keyExtractor={(item) => item.code}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={localStyles.listContainer}
          ListEmptyComponent={
            <EmptyStateCard
              icon="map-search-outline"
              title={t("exploreEmptyState")}
              subtitle={t("exploreEmptyHint")}
            />
          }
        />
      </ContentContainer>
    </View>
  );
};

const localStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  favCard: {
    flexDirection: "row",
    alignItems: "center",
  },
  heartButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  backRow: {
    paddingHorizontal: commonTokens.spacing.sm,
  },
  searchBar: {
    marginHorizontal: commonTokens.spacing.md,
    marginTop: commonTokens.spacing.xs,
    marginBottom: commonTokens.spacing.sm,
  },
  listContainer: {
    paddingHorizontal: commonTokens.spacing.md,
    paddingBottom: commonTokens.spacing.xxl,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: commonTokens.spacing.md,
  },
});

export default FavoritesScreen;
