import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import { REGION_KEYS } from "./region";

const CONTINENTS = ["Europe", "Asia", "Americas", "Africa", "Oceania"] as const;

// Fits three tiles in a row on a 320dp screen; grows with the text so names stay whole.
const TILE_BASIS = 88;

interface ContinentPickerProps {
  onSelect: (region: string) => void;
}

export function ContinentPicker({ onSelect }: ContinentPickerProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors } = theme;
  const { fontScale } = useWindowDimensions();
  const flexBasis = TILE_BASIS * Math.max(fontScale, 1);

  return (
    <View testID="continent-picker" style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
        {t("exploreByContinent")}
      </Text>
      <View style={styles.grid}>
        {CONTINENTS.map((region) => (
          <TouchableOpacity
            key={region}
            testID={`continent-${region}`}
            onPress={() => onSelect(region)}
            accessibilityRole="button"
            accessibilityLabel={t(REGION_KEYS[region])}
            activeOpacity={0.78}
            style={[
              styles.tile,
              { flexBasis, backgroundColor: colors.surface, borderColor: colors.primaryFill },
            ]}
          >
            <MaterialCommunityIcons name="earth" size={24} color={colors.buttonStrong} />
            <Text style={[styles.label, { color: colors.text }]}>{t(REGION_KEYS[region])}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: commonTokens.spacing.md,
  },
  heading: {
    ...commonTokens.typography.titleLg,
    marginBottom: commonTokens.spacing.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: commonTokens.spacing.sm,
  },
  tile: {
    flexGrow: 1,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
    gap: commonTokens.spacing.xs,
    padding: commonTokens.spacing.sm,
    borderWidth: 1,
    borderRadius: commonTokens.borderRadius.lg,
    ...commonTokens.shadows.sm,
  },
  label: {
    ...commonTokens.typography.buttonSmall,
    textAlign: "center",
  },
});
