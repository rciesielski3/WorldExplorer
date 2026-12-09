import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import { Card } from "./Card";

/** Below this width a tile moves to its own row (320 dp phones, large fonts). */
export const FACT_TILE_MIN_WIDTH = 132;

export interface FactTileProps {
  /** MaterialCommunityIcons glyph name. */
  icon: string;
  label: string;
  value: string;
}

/**
 * Glass tile with a small label and a value. Read as one element
 * ("label: value"); the text wraps instead of truncating so large font scales
 * and long values (several languages) stay complete.
 */
function FactTileBase({ icon, label, value }: FactTileProps) {
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <View style={styles.cell}>
      <Card
        variant="glass"
        testID={`fact-tile-${label}`}
        accessibilityLabel={`${label}: ${value}`}
        style={styles.tile}
      >
        <View style={styles.labelRow}>
          <MaterialCommunityIcons name={icon} size={16} color={colors.textSubtle} />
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
  tile: { padding: commonTokens.spacing.sm },
  labelRow: { flexDirection: "row", alignItems: "center", gap: commonTokens.spacing.xs },
  label: { ...commonTokens.typography.bodySm, flexShrink: 1 },
  value: { ...commonTokens.typography.titleMd, marginTop: commonTokens.spacing.xs },
});
