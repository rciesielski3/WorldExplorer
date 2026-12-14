import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Image } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../context/ThemeContext";
import { Country, getLocalizedCountryName } from "../../../utils/countries";
import { commonTokens } from "../../../theme/tokens";
import { FLAG_ASSETS } from "../../../utils/flagAssets";

interface DailyChallengeCardProps {
  country: Country;
  onPress: () => void;
  testID?: string;
}

export const DailyChallengeCard: React.FC<DailyChallengeCardProps> = ({
  country,
  onPress,
  testID,
}) => {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { colors } = theme;

  // Reuses the same localized-name fallback logic as the rest of the app
  // (see utils/countries.ts) instead of reimplementing it here.
  const countryName = getLocalizedCountryName(country, i18n.language);

  return (
    <View
      style={[styles.container, { backgroundColor: colors.card, shadowColor: colors.shadow }]}
      testID={testID}
    >
      <View style={styles.header}>
        <Image
          testID={`${testID || "daily-card"}-flag`}
          source={FLAG_ASSETS[country.flagPath]}
          style={styles.flag}
          resizeMode="contain"
          accessible={false}
        />
        <Text style={[styles.countryName, { color: colors.text }]}>{countryName}</Text>
      </View>

      <Text style={[styles.label, { color: colors.textSubtle }]}>{t("dailyChallenge")}</Text>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.primaryFill }]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t("learnAndQuiz")}
        accessibilityHint={t("a11yStartDailyChallenge", { name: countryName })}
        activeOpacity={0.8}
        testID={`${testID || "daily-card"}-button`}
      >
        <Text style={[styles.buttonText, { color: colors.onFill }]}>{t("learnAndQuiz")}</Text>
      </TouchableOpacity>
    </View>
  );
};

const FLAG_WIDTH = 48;
const FLAG_HEIGHT = 32;

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: commonTokens.spacing.md,
    marginVertical: commonTokens.spacing.md,
    elevation: 2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: commonTokens.spacing.md,
  },
  flag: {
    width: FLAG_WIDTH,
    height: FLAG_HEIGHT,
    marginRight: commonTokens.spacing.sm,
  },
  countryName: {
    fontSize: 18,
    fontWeight: "600",
  },
  label: {
    fontSize: 12,
    marginBottom: commonTokens.spacing.md,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  button: {
    minHeight: commonTokens.touchTarget.minimum,
    paddingVertical: commonTokens.spacing.md,
    paddingHorizontal: commonTokens.spacing.lg,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    ...commonTokens.typography.button,
    textAlign: "center",
  },
});
