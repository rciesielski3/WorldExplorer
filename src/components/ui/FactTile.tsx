import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import { Card } from "./Card";

/** Below this width a tile moves to its own row (320 dp phones, large fonts). */
export const FACT_TILE_MIN_WIDTH = 132;

const ICON_SIZE = 22;
/** Keeps short tiles roomy; content still grows past it at large font scales. */
export const FACT_TILE_MIN_HEIGHT = 96;

export interface FactTileProps {
  /** MaterialCommunityIcons glyph name. */
  icon: string;
  label: string;
  value: string;
}

/**
 * Tinted tile with a small label and a value. Read as one element
 * ("label: value"); the text wraps instead of truncating so large font scales
 * and long values (several languages) stay complete.
 */
function FactTileBase({ icon, label, value }: FactTileProps) {
  const { theme } = useTheme();
  const { colors, tileGradient } = theme;

  return (
    <View style={styles.cell}>
      <Card
        variant="glass"
        gradient={tileGradient}
        testID={`fact-tile-${label}`}
        accessibilityLabel={`${label}: ${value}`}
        style={styles.tile}
        containerStyle={styles.pressable}
      >
        <View style={styles.labelRow}>
          <MaterialCommunityIcons name={icon} size={ICON_SIZE} color={colors.textSubtle} />
          <Text style={[styles.label, { color: colors.textSubtle }]}>{label}</Text>
        </View>
        <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
      </Card>
    </View>
  );
}

export const FactTile = memo(FactTileBase);

const styles = StyleSheet.create({
  // Two per row on a phone; wraps to one per row when the text needs the width.
  cell: { flexGrow: 1, flexBasis: "45%", minWidth: FACT_TILE_MIN_WIDTH },
  pressable: { flexGrow: 1 },
  tile: {
    flexGrow: 1,
    minHeight: FACT_TILE_MIN_HEIGHT,
    justifyContent: "center",
    padding: commonTokens.spacing.md,
  },
  labelRow: { flexDirection: "row", alignItems: "center", gap: commonTokens.spacing.xs },
  label: { ...commonTokens.typography.bodyMd, flexShrink: 1 },
  value: { ...commonTokens.typography.titleLg, marginTop: commonTokens.spacing.sm },
});
