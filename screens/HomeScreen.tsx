import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavBarInset } from "../hooks/useNavBarInset";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { StackScreenProps } from "@react-navigation/stack";

import { useTheme } from "../context/ThemeContext";
import { getStyles } from "../styles";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { ContentContainer } from "../src/components/ContentContainer";
import { getDailyCountry } from "../utils/dailyCountry";
import { fetchCountries } from "../utils/countries";
import { useQuizHistory } from "../context/QuizHistoryContext";
import { logger } from "../utils/logger";
import { getTodayChallenge } from "../utils/dailyChallenge";
import { HeroDailyCountry } from "../src/components/ui/HeroDailyCountry";
import { Skeleton } from "../src/components/ui/Skeleton";
import { useScreenActive } from "../hooks/useScreenActive";
import { useGreeting } from "../hooks/useGreeting";
import { DailyChallengeCard } from "../src/components/ui/DailyChallengeCard";
import { countries } from "../utils/countries";
import { commonTokens } from "../theme/tokens";
import type { Country } from "../utils/countries";
import type { DailyChallengeData } from "../utils/dailyChallenge";
import type { RootStackParamList } from "../types/navigation";

const HERO_SKELETON_HEIGHT = 280;

type HomeScreenProps = StackScreenProps<RootStackParamList, "Home">;

type HomeActionScreen = "Explore" | "Map" | "Quiz" | "Favorites" | "Settings";

interface HomeAction {
  key: string;
  icon: string;
  label: string;
  subtitle: string;
  screen: HomeActionScreen;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { t } = useTranslation();
  const [dailyCountry, setDailyCountry] = React.useState<Country | null>(null);
  const [isDailyCountryLoading, setIsDailyCountryLoading] = React.useState<boolean>(true);

  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const navBarInset = useNavBarInset();
  const styles = getStyles(theme);
  const { getStats } = useQuizHistory();
  const greeting = useGreeting();
  const stats = getStats();
  const streak = stats.currentStreak;

  const [todayChallenge, setTodayChallenge] = React.useState<DailyChallengeData | null>(null);

  const localStyles = React.useMemo(
    () =>
      StyleSheet.create({
        scrollContent: {
          flexGrow: 1,
          justifyContent: "center",
        },
        greetingBlock: {
          alignItems: "center",
          marginBottom: commonTokens.spacing.md,
        },
        greeting: {
          ...commonTokens.typography.bodyLg,
          color: theme.colors.textSubtle,
        },
        unavailable: {
          ...commonTokens.typography.bodyMd,
          color: theme.colors.textSubtle,
          textAlign: "center",
        },
        statsBtn: {
          alignItems: "center",
          justifyContent: "center",
          marginTop: 16,
          paddingVertical: 12,
          paddingHorizontal: 20,
          borderRadius: 12,
          backgroundColor: theme.colors.primaryLight,
        },
        statsBadge: {
          fontSize: 24,
          fontWeight: "700",
          color: theme.colors.buttonStrong,
          marginBottom: 4,
        },
        statsLabel: {
          fontSize: 14,
          fontWeight: "500",
          color: theme.colors.buttonStrong,
        },
        streakContainer: {
          flexDirection: "row",
          alignItems: "center",
          borderRadius: 12,
          padding: commonTokens.spacing.md,
          marginTop: commonTokens.spacing.lg,
          marginBottom: commonTokens.spacing.sm,
          backgroundColor: theme.colors.card,
          elevation: 1,
        },
        streakEmoji: {
          fontSize: 24,
          marginRight: commonTokens.spacing.md,
        },
        streakContent: {
          flex: 1,
        },
        streakText: {
          fontSize: 14,
          fontWeight: "600",
          marginBottom: commonTokens.spacing.xs,
          color: theme.colors.text,
        },
        progressBarTrack: {
          height: 4,
          backgroundColor: "rgba(0, 0, 0, 0.1)",
          borderRadius: 2,
          overflow: "hidden",
        },
        progressBarFill: {
          height: "100%",
          backgroundColor: theme.colors.primary,
        },
      }),
    [theme],
  );

  const HOME_ACTIONS: HomeAction[] = [
    {
      key: "explore",
      icon: "earth",
      label: t("explore"),
      subtitle: t("homeExploreSubtitle"),
      screen: "Explore",
    },
    {
      key: "map",
      icon: "map-outline",
      label: t("map"),
      subtitle: t("homeMapSubtitle"),
      screen: "Map",
    },
    {
      key: "quiz",
      icon: "puzzle-outline",
      label: t("quiz"),
      subtitle: t("homeQuizSubtitle"),
      screen: "Quiz",
    },
    {
      key: "favorites",
      icon: "heart-outline",
      label: t("favorites"),
      subtitle: t("homeFavoritesSubtitle"),
      screen: "Favorites",
    },
    {
      key: "settings",
      icon: "cog-outline",
      label: t("settings"),
      subtitle: t("homeSettingsSubtitle"),
      screen: "Settings",
    },
  ];

  const countriesRef = React.useRef<Country[]>([]);
  const screenActive = useScreenActive();

  // Re-pick the country for the current UTC day (midnight rollover).
  const refreshDailyCountry = React.useCallback(() => {
    if (countriesRef.current.length) setDailyCountry(getDailyCountry(countriesRef.current));
  }, []);

  React.useEffect(() => {
    if (screenActive) refreshDailyCountry();
  }, [screenActive, refreshDailyCountry]);

  React.useEffect(() => {
    fetchCountries()
      .then((countriesData: Country[]) => {
        countriesRef.current = countriesData;
        setDailyCountry(getDailyCountry(countriesData));
      })
      .catch((error: Error) => {
        logger.error("Failed to fetch countries for daily country", {
          context: "HomeScreen",
          timestamp: new Date().toISOString(),
          metadata: {
            action: "loadDailyCountry",
            error: error instanceof Error ? error.message : String(error),
          },
        });
      })
      .finally(() => setIsDailyCountryLoading(false));
  }, []);

  React.useEffect(() => {
    const loadChallenge = async () => {
      try {
        const challenge = await getTodayChallenge(countries);
        setTodayChallenge(challenge);
      } catch (error) {
        logger.warn("Failed to load daily challenge", {
          context: "HomeScreen",
          timestamp: new Date().toISOString(),
          metadata: {
            error: error instanceof Error ? error.message : String(error),
          },
        });
      }
    };
    loadChallenge();
  }, []);

  const handleDailyChallengePress = () => {
    // Open the country-of-the-day details first; the quiz is started from
    // there. Streak completion is derived from quiz history, so it does not
    // depend on how the quiz is reached.
    const country = todayChallenge
      ? countries.find((c) => c.code === todayChallenge.countryCode)
      : undefined;
    if (country) {
      navigation.navigate("CountryDetails", { country, fromDailyChallenge: true });
    }
  };

  return (
    <View style={[styles.screenRoot, { paddingTop: insets.top, paddingBottom: navBarInset }]}>
      <ScreenBackground gradient="home" />
      <ContentContainer>
        <ScrollView
          testID="home-scroll"
          style={styles.homeScroll}
          contentContainerStyle={[styles.homeScrollContent, localStyles.scrollContent]}
          showsVerticalScrollIndicator={false}
        >
          <View style={localStyles.greetingBlock}>
            <Text style={localStyles.greeting}>{t(greeting)}</Text>
            <Text style={styles.homeTitle}>{t("welcome")} World Explorer</Text>
          </View>

          {isDailyCountryLoading ? (
            <Skeleton height={HERO_SKELETON_HEIGHT} radius={commonTokens.borderRadius.xl} />
          ) : dailyCountry ? (
            <HeroDailyCountry
              country={dailyCountry}
              onExpire={refreshDailyCountry}
              onPress={() => navigation.navigate("CountryDetails", { country: dailyCountry })}
            />
          ) : (
            <Text style={localStyles.unavailable}>{t("dailyCountryUnavailable")}</Text>
          )}

          {streak > 0 && (
            <View style={localStyles.streakContainer} testID="streak-badge">
              <Text style={localStyles.streakEmoji}>🔥</Text>
              <View style={localStyles.streakContent}>
                <Text style={localStyles.streakText}>{t("streakDays", { count: streak })}</Text>
                <View style={localStyles.progressBarTrack}>
                  <View
                    style={[
                      localStyles.progressBarFill,
                      { width: `${Math.min((streak / 365) * 100, 100)}%` },
                    ]}
                  />
                </View>
              </View>
            </View>
          )}

          {todayChallenge && (
            <DailyChallengeCard
              country={countries.find((c) => c.code === todayChallenge.countryCode)!}
              onPress={handleDailyChallengePress}
              testID="daily-challenge-card"
            />
          )}

          <View style={styles.homeQuickActions}>
            <View style={styles.homeActionGrid}>
              {HOME_ACTIONS.map((item) => (
                <TouchableOpacity
                  key={item.key}
                  style={styles.homeActionCard}
                  onPress={() => navigation.navigate(item.screen)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}. ${item.subtitle}`}
                  activeOpacity={0.78}
                >
                  <View style={styles.homeActionIcon}>
                    <MaterialCommunityIcons
                      name={item.icon as any}
                      size={24}
                      color={theme.colors.onAccent}
                    />
                  </View>
                  <Text style={styles.homeActionTitle}>{item.label}</Text>
                  <Text style={styles.homeActionSubtitle}>{item.subtitle}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {stats.totalQuizzes > 0 && (
              <TouchableOpacity
                onPress={() => navigation.navigate("QuizStats")}
                accessibilityRole="button"
                accessibilityLabel={`${stats.totalQuizzes} ${t("quizzes")}`}
                accessibilityHint={t("a11yViewQuizStats")}
                style={localStyles.statsBtn}
                testID="quiz-stats-btn"
              >
                <Text style={localStyles.statsBadge}>{stats.totalQuizzes}</Text>
                <Text style={localStyles.statsLabel}>{t("quizzes")}</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </ContentContainer>
    </View>
  );
};

export default HomeScreen;
