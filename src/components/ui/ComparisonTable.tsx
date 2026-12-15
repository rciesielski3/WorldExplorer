import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../context/ThemeContext";
import { Country, getLocalizedCountryName } from "../../../utils/countries";
import { formatPopulation, formatNumber, formatLanguages } from "../../../utils/formatters";
import { commonTokens } from "../../../theme/tokens";

interface ComparisonTableProps {
  countries: Country[];
}

interface StatRow {
  labelKey: string;
  values: string[];
}

export const ComparisonTable: React.FC<ComparisonTableProps> = ({ countries }) => {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const { colors } = theme;

  const stats: StatRow[] = [
    {
      labelKey: "capital",
      values: countries.map((c) => c.capital || t("noData")),
    },
    {
      labelKey: "population",
      values: countries.map((c) => formatPopulation(c.population, i18n.language) ?? t("noData")),
    },
    {
      labelKey: "area",
      values: countries.map((c) =>
        c.area ? (formatNumber(c.area, i18n.language) ?? t("noData")) : t("noData"),
      ),
    },
    {
      labelKey: "region",
      values: countries.map((c) => c.region || t("noData")),
    },
    {
      labelKey: "languages",
      values: countries.map((c) => formatLanguages(c.languages) ?? t("noData")),
    },
  ];

  // One column per country; each statistic's label spans the row above its values,
  // so nothing needs horizontal scrolling at 320dp or with large text.
  return (
    <View
      testID="comparison-table"
      style={[localStyles.table, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}
    >
      <View style={[localStyles.row, localStyles.divider, { borderColor: colors.cardBorder }]}>
        {countries.map((country) => (
          <View
            key={country.code}
            testID={`comparison-column-${country.code}`}
            style={localStyles.cell}
          >
            <Text style={[localStyles.headerText, { color: colors.text }]}>
              {getLocalizedCountryName(country, i18n.language)}
            </Text>
          </View>
        ))}
      </View>

      {stats.map((stat, idx) => (
        <View
          key={stat.labelKey}
          style={[
            localStyles.divider,
            {
              borderColor: colors.cardBorder,
              backgroundColor: idx % 2 === 0 ? colors.surfaceSubtle : "transparent",
            },
          ]}
        >
          <Text style={[localStyles.labelText, { color: colors.textSubtle }]}>
            {t(stat.labelKey)}
          </Text>
          <View style={localStyles.row}>
            {stat.values.map((value, valueIdx) => (
              <View key={countries[valueIdx].code} style={localStyles.cell}>
                <Text style={[localStyles.cellText, { color: colors.text }]}>{value}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
};

const localStyles = StyleSheet.create({
  table: {
    borderWidth: 1,
    borderRadius: commonTokens.borderRadius.md,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
  },
  divider: {
    borderBottomWidth: 1,
  },
  cell: {
    flex: 1,
    padding: commonTokens.spacing.sm,
  },
  headerText: {
    ...commonTokens.typography.titleMd,
    textAlign: "center",
  },
  labelText: {
    ...commonTokens.typography.bodySm,
    paddingTop: commonTokens.spacing.sm,
    textAlign: "center",
  },
  cellText: {
    ...commonTokens.typography.bodyMd,
    textAlign: "center",
  },
});
