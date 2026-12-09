import React, { memo, useCallback } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { getLocalizedCountryName, type Country } from "../../../utils/countries";
import { FLAG_ASSETS } from "../../../utils/flagAssets";
import { formatPopulation } from "../../../utils/formatters";
import { triggerLightHaptic } from "../../../utils/haptics";
import { commonTokens, motion, type RegionGradientKey } from "../../../theme/tokens";

export interface CountryCardProps {
  country: Country;
  /** Position in the list; only the first screenful animates in. */
  index: number;
  isFavorite: boolean;
  onPress: (country: Country) => void;
  onToggleFavorite: (country: Country) => void;
  onCompare: (country: Country) => void;
}

/** Cards past this index are already on screen when the list appears. */
export const ENTERING_ANIMATION_LIMIT = 6;
/** Minimum card height; the Explore skeleton uses the same value. */
export const COUNTRY_CARD_MIN_HEIGHT = 168;
const FLAG_WIDTH = 48;
const FLAG_HEIGHT = 36;
const POP_FROM_SCALE = 0.6;

/**
 * Explore grid card: region gradient under a scrim (white text stays AA),
 * flag, name and facts from the data. The card body opens the country; the
 * favorite and compare buttons are siblings of it, not nested buttons.
 */
function CountryCardBase({
  country,
  index,
  isFavorite,
  onPress,
  onToggleFavorite,
  onCompare,
}: CountryCardProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { reduced, entering } = useMotion();
  const heartScale = useSharedValue(1);

  const { colors, hero, regionGradients } = theme;
  const gradient = regionGradients[country.region as RegionGradientKey] ?? regionGradients.default;
  const name = getLocalizedCountryName(country, i18n.language);
  const facts = [country.capital, country.region, formatPopulation(country.population)].filter(
    Boolean,
  );

  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  const handleToggle = useCallback(() => {
    if (!reduced) {
      heartScale.value = POP_FROM_SCALE;
      heartScale.value = withSpring(1, motion.spring.pop);
    }
    void triggerLightHaptic();
    onToggleFavorite(country);
  }, [reduced, heartScale, onToggleFavorite, country]);

  const handlePress = useCallback(() => onPress(country), [onPress, country]);
  const handleCompare = useCallback(() => onCompare(country), [onCompare, country]);

  return (
    <Animated.View
      testID={`country-card-root-${country.code}`}
      entering={index < ENTERING_ANIMATION_LIMIT ? entering(index) : undefined}
      style={styles.root}
    >
      <View testID={`country-card-container-${country.code}`} style={styles.container}>
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          testID={`country-card-scrim-${country.code}`}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: hero.scrim }]}
        />
        <TouchableOpacity
          testID={`country-card-${country.code}`}
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${facts.join(", ")}`}
          accessibilityHint={t("a11yViewCountryDetails", { name })}
          activeOpacity={0.78}
          style={styles.body}
        >
          <Image
            source={FLAG_ASSETS[country.flagPath]}
            style={styles.flag}
            resizeMode="contain"
            accessible={false}
          />
          <Text
            testID={`country-card-name-${country.code}`}
            style={[styles.name, { color: colors.onAccent }]}
          >
            {name}
          </Text>
          <Text style={[styles.meta, { color: colors.onAccent }]}>{facts.join(" · ")}</Text>
        </TouchableOpacity>
        <View style={styles.actions}>
          <TouchableOpacity
            testID={`favorite-${country.code}`}
            onPress={handleToggle}
            accessibilityRole="button"
            accessibilityLabel={t(isFavorite ? "a11yRemoveFavorite" : "a11yAddFavorite", { name })}
            accessibilityState={{ selected: isFavorite }}
            style={styles.action}
          >
            <Animated.View style={heartStyle}>
              <MaterialCommunityIcons
                name={isFavorite ? "heart" : "heart-outline"}
                size={24}
                color={colors.onAccent}
              />
            </Animated.View>
          </TouchableOpacity>
          <TouchableOpacity
            testID={`compare-${country.code}`}
            onPress={handleCompare}
            accessibilityRole="button"
            accessibilityLabel={t("addToComparison", { country: name })}
            style={styles.action}
          >
            <MaterialCommunityIcons name="compare-horizontal" size={24} color={colors.onAccent} />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

export const CountryCard = memo(CountryCardBase);

const styles = StyleSheet.create({
  // maxWidth keeps a lone last item at the width of a paired one.
  root: { flex: 1, maxWidth: "50%", padding: commonTokens.spacing.xs },
  container: {
    flexGrow: 1,
    minHeight: COUNTRY_CARD_MIN_HEIGHT,
    borderRadius: commonTokens.borderRadius.xl,
    overflow: "hidden",
  },
  body: { flexGrow: 1, padding: commonTokens.spacing.sm },
  flag: {
    width: FLAG_WIDTH,
    height: FLAG_HEIGHT,
    borderRadius: commonTokens.borderRadius.sm,
  },
  name: { ...commonTokens.typography.titleLg, flexShrink: 1, marginTop: commonTokens.spacing.sm },
  meta: { ...commonTokens.typography.bodyMd, marginTop: commonTokens.spacing.xs },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: commonTokens.spacing.xs,
  },
  action: {
    minWidth: commonTokens.touchTarget.minimum,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
  },
});
