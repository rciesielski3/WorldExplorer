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
import { getTodayChallenge, toLocalDateKey } from "../utils/dailyChallenge";
import { HeroDailyCountry } from "../src/components/ui/HeroDailyCountry";
import { Skeleton } from "../src/components/ui/Skeleton";
import { useScreenActive } from "../hooks/useScreenActive";
import { useGreeting } from "../hooks/useGreeting";
import { StreakCard } from "../src/components/ui/StreakCard";
import { useStreakCelebration } from "../hooks/useStreakCelebration";
import { getWeekActivity, nextMilestone } from "../utils/streak";
import { DailyChallengeCard } from "../src/components/ui/DailyChallengeCard";
import { countries } from "../utils/countries";
import { commonTokens, type AccentKey } from "../theme/tokens";
import type { Country } from "../utils/countries";
import type { DailyChallengeData } from "../utils/dailyChallenge";
import type { RootStackParamList } from "../types/navigation";

const HERO_SKELETON_HEIGHT = 280;

type HomeScreenProps = StackScreenProps<RootStackParamList, "Home">;

type HomeActionScreen = "Explore" | "Map" | "Quiz" | "Favorites" | "Settings";

interface HomeAction {
  key: AccentKey;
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
  const { getStats, getSessions } = useQuizHistory();
  const greeting = useGreeting();
  const stats = getStats();
  const streak = stats.currentStreak;
  const week = getWeekActivity(getSessions(), new Date());
  const milestone = nextMilestone(streak);
  // The milestone celebration is the single climax on Home while it plays.
  const celebrating = useStreakCelebration(streak);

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
        streakWrap: {
          marginTop: commonTokens.spacing.lg,
          marginBottom: commonTokens.spacing.sm,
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

  // Home stays mounted, so the challenge is reloaded when the local day changes
  // (`useGreeting` re-renders the screen at midnight).
  const todayKey = toLocalDateKey(Date.now());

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
  }, [todayKey]);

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
              paused={celebrating !== null}
              onExpire={refreshDailyCountry}
              onPress={() => navigation.navigate("CountryDetails", { country: dailyCountry })}
            />
          ) : (
            <Text style={localStyles.unavailable}>{t("dailyCountryUnavailable")}</Text>
          )}

          {streak > 0 && (
            <View style={localStyles.streakWrap}>
              <StreakCard
                streak={streak}
                week={week}
                milestone={milestone}
                celebrating={celebrating}
                testID="streak-badge"
              />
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
                  testID={`home-action-${item.key}`}
                  style={[styles.homeActionCard, { borderColor: theme.accents[item.key].border }]}
                  onPress={() => navigation.navigate(item.screen)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}. ${item.subtitle}`}
                  activeOpacity={0.78}
                >
                  <View
                    testID={`home-action-tint-${item.key}`}
                    style={[
                      styles.homeActionBody,
                      { backgroundColor: theme.accents[item.key].tint },
                    ]}
                  >
                    <View
                      testID={`home-action-icon-${item.key}`}
                      style={[
                        styles.homeActionIcon,
                        { backgroundColor: theme.accents[item.key].solid },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={item.icon as any}
                        size={24}
                        color={theme.colors.onAccent}
                      />
                    </View>
                    <Text style={styles.homeActionTitle}>{item.label}</Text>
                    <Text style={styles.homeActionSubtitle}>{item.subtitle}</Text>
                  </View>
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
