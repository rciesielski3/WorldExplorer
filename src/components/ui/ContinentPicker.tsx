import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import { REGION_KEYS } from "./region";

const CONTINENTS = ["Europe", "Asia", "Americas", "Africa", "Oceania"] as const;

const MAX_COLUMNS = 3;
// Room for the longest continent name ("Amériques") on one line at font scale 1.
const MIN_TILE_WIDTH = 86;
// The Home screen's padding on both sides of the picker.
const SCREEN_PADDING = commonTokens.spacing.md * 2;

/** Tiles per row: three, or fewer when large text would not fit. */
function getColumns(windowWidth: number, fontScale: number) {
  const { layout, spacing } = commonTokens;
  const width = Math.min(windowWidth, layout.maxContentWidth) - SCREEN_PADDING;
  const tile = MIN_TILE_WIDTH * Math.max(fontScale, 1);
  const fitting = Math.floor((width + spacing.sm) / (tile + spacing.sm));
  return Math.min(Math.max(fitting, 1), MAX_COLUMNS);
}

interface ContinentPickerProps {
  onSelect: (region: string) => void;
}

export function ContinentPicker({ onSelect }: ContinentPickerProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors } = theme;
  const { width, fontScale } = useWindowDimensions();
  const columns = getColumns(width, fontScale);
  const rows = Array.from({ length: Math.ceil(CONTINENTS.length / columns) }, (_, index) =>
    CONTINENTS.slice(index * columns, (index + 1) * columns),
  );

  return (
    <View testID="continent-picker" style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
        {t("exploreByContinent")}
      </Text>
      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row[0]} testID="continent-row" style={styles.row}>
            {row.map((region) => (
              <TouchableOpacity
                key={region}
                testID={`continent-${region}`}
                onPress={() => onSelect(region)}
                accessibilityRole="button"
                accessibilityLabel={t(REGION_KEYS[region])}
                activeOpacity={0.78}
                style={[
                  styles.tile,
                  { backgroundColor: colors.surface, borderColor: colors.primaryFill },
                ]}
              >
                <MaterialCommunityIcons name="earth" size={24} color={colors.buttonStrong} />
                <Text style={[styles.label, { color: colors.text }]}>{t(REGION_KEYS[region])}</Text>
              </TouchableOpacity>
            ))}
          </View>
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
    gap: commonTokens.spacing.sm,
  },
  row: {
    flexDirection: "row",
    gap: commonTokens.spacing.sm,
  },
  tile: {
    flex: 1,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
    gap: commonTokens.spacing.xs,
    paddingVertical: commonTokens.spacing.sm,
    paddingHorizontal: commonTokens.spacing.xs,
    borderWidth: 1,
    borderRadius: commonTokens.borderRadius.lg,
    ...commonTokens.shadows.sm,
  },
  label: {
    ...commonTokens.typography.buttonSmall,
    textAlign: "center",
  },
});
