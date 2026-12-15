import React, { useRef, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useQuizHistory } from "../context/QuizHistoryContext";
import { useTheme } from "../context/ThemeContext";
import { ACHIEVEMENTS } from "../utils/achievements";
import { getStyles } from "../styles";
import { commonTokens } from "../theme/tokens";
import { ConfirmDialog } from "../src/components/ui/ConfirmDialog";
import EmptyStateCard from "../src/components/ui/EmptyStateCard";
import { Skeleton } from "../src/components/ui/Skeleton";
import { StreakCard } from "../src/components/ui/StreakCard";
import { NoticeDialog, Notice } from "./settings/SettingsParts";
import { AnimatedNumber } from "../src/components/ui/AnimatedNumber";
import { ContentContainer } from "../src/components/ContentContainer";
import { ScreenReaderHeader } from "../src/components/ui/ScreenReaderHeader";
import { TopBar } from "../src/components/Navigation/TopBar";
import { goBackOrHome } from "../src/components/ui/BackButton";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { logger } from "../utils/logger";
import { getWeekActivity, nextMilestone } from "../utils/streak";

const STAT_SKELETON_KEYS = ["total", "streak", "best"];
const STAT_CARD_MIN_HEIGHT = 90;

const formatPercent = (n: number) => `${Math.round(n)}%`;

interface QuizStatsScreenProps {
  navigation: {
    navigate: (screen: "Home") => void;
    goBack: () => void;
    canGoBack?: () => boolean;
  };
}

export const QuizStatsScreen = ({ navigation }: QuizStatsScreenProps) => {
  const { getStats, getSessions, clearHistory, isLoading } = useQuizHistory();
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = getStyles(theme);

  const stats = getStats();
  const streak = stats.currentStreak;

  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  // ConfirmDialog has no double-tap guard and state updates are async, so a ref
  // set synchronously keeps a second tap on Confirm from clearing twice.
  const clearing = useRef(false);

  const handleConfirmClear = () => {
    if (clearing.current) {
      return;
    }
    clearing.current = true;
    setConfirmClear(false);
    void clearHistory()
      .catch((error) => {
        logger.error("Failed to clear quiz history", {
          context: "QuizStatsScreen",
          timestamp: new Date().toISOString(),
          metadata: { error: error instanceof Error ? error.message : String(error) },
        });
        setNotice({ title: t("error"), message: t("clearHistoryFailed") });
      })
      .finally(() => {
        clearing.current = false;
      });
  };

  const labelStyle = [styles.countryStatLabel, { color: theme.colors.textSubtle, opacity: 1 }];

  return (
    <View style={localStyles.root}>
      <ScreenBackground gradient="explore" />
      <TopBar showBack onBackPress={() => goBackOrHome(navigation)} />
      {/* The top bar already covers the top inset. */}
      <SafeAreaView style={localStyles.safeArea} edges={["left", "right", "bottom"]}>
        <ContentContainer>
          <ScrollView
            contentContainerStyle={localStyles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <ScreenReaderHeader label={t("quizStatistics")} />
            {!isLoading && streak > 0 && (
              <View style={localStyles.streakCard}>
                <StreakCard
                  streak={streak}
                  week={getWeekActivity(getSessions(), new Date())}
                  milestone={nextMilestone(streak)}
                  testID="stats-streak-card"
                />
              </View>
            )}

            {!isLoading && stats.totalQuizzes === 0 && (
              <View style={localStyles.streakCard}>
                <EmptyStateCard
                  icon="chart-box-outline"
                  title={t("quizStatsEmptyTitle")}
                  subtitle={t("quizStatsEmptyHint")}
                />
              </View>
            )}

            {isLoading ? (
              <View style={localStyles.statsGrid} testID="stats-skeleton">
                {STAT_SKELETON_KEYS.map((key) => (
                  <View key={key} style={localStyles.statSkeleton}>
                    <Skeleton height={STAT_CARD_MIN_HEIGHT} />
                  </View>
                ))}
              </View>
            ) : (
              <View style={localStyles.statsGrid}>
                <View
                  style={[
                    localStyles.statCard,
                    { borderColor: theme.colors.primary, backgroundColor: theme.colors.card },
                  ]}
                  testID="stat-total-quizzes"
                  accessible
                  accessibilityLabel={`${t("totalQuizzes")}: ${stats.totalQuizzes}`}
                >
                  <AnimatedNumber
                    value={stats.totalQuizzes}
                    style={[styles.countryStatValue, { color: theme.colors.text }]}
                  />
                  <Text style={labelStyle}>{t("totalQuizzes")}</Text>
                </View>

                <View
                  style={[
                    localStyles.statCard,
                    { borderColor: theme.colors.secondary, backgroundColor: theme.colors.card },
                  ]}
                  testID="stat-current-streak"
                  accessible
                  accessibilityLabel={`${t("currentStreak")}: ${stats.currentStreak}`}
                >
                  <AnimatedNumber
                    value={stats.currentStreak}
                    style={[styles.countryStatValue, { color: theme.colors.text }]}
                  />
                  <Text style={labelStyle}>{t("currentStreak")}</Text>
                </View>

                <View
                  style={[
                    localStyles.statCard,
                    { borderColor: theme.colors.success, backgroundColor: theme.colors.card },
                  ]}
                  testID="stat-best-score"
                  accessible
                  accessibilityLabel={`${t("bestScore")}: ${`${stats.bestScore}%`}`}
                >
                  <AnimatedNumber
                    value={stats.bestScore}
                    format={formatPercent}
                    style={[styles.countryStatValue, { color: theme.colors.text }]}
                  />
                  <Text style={labelStyle}>{t("bestScore")}</Text>
                </View>
              </View>
            )}

            <Text style={[styles.subtitle, localStyles.sectionTitle]} accessibilityRole="header">
              {t("achievements")}
            </Text>

            <View style={localStyles.achievementsGrid}>
              {ACHIEVEMENTS.map((achievement) => (
                <View
                  key={achievement.id}
                  style={[
                    localStyles.achievementBadge,
                    { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  ]}
                  testID={`achievement-${achievement.id}`}
                >
                  <Text style={localStyles.achievementIcon}>{achievement.icon}</Text>
                  <Text
                    style={[
                      styles.countryMetaText,
                      localStyles.achievementLabel,
                      { color: theme.colors.textSubtle, opacity: 1 },
                    ]}
                  >
                    {t(achievement.labelKey)}
                  </Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              testID="clear-history-btn"
              style={[localStyles.clearButton, { backgroundColor: theme.colors.errorFill }]}
              onPress={() => setConfirmClear(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t("clearHistory")}
            >
              <Text style={[localStyles.clearButtonText, { color: theme.colors.onFill }]}>
                {t("clearHistory")}
              </Text>
            </TouchableOpacity>
          </ScrollView>

          <ConfirmDialog
            visible={confirmClear}
            title={t("clearHistoryTitle")}
            message={t("clearHistoryMessage")}
            confirmLabel={t("clearHistoryConfirm")}
            cancelLabel={t("cancel")}
            destructive
            onConfirm={handleConfirmClear}
            onCancel={() => setConfirmClear(false)}
          />
          <NoticeDialog notice={notice} onClose={() => setNotice(null)} />
        </ContentContainer>
      </SafeAreaView>
    </View>
  );
};

const localStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: commonTokens.spacing.md,
    paddingBottom: commonTokens.spacing.xxl,
  },
  streakCard: {
    marginBottom: commonTokens.spacing.lg,
  },
  sectionTitle: {
    marginBottom: commonTokens.spacing.md,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: commonTokens.spacing.sm,
    marginBottom: commonTokens.spacing.lg,
  },
  statSkeleton: {
    flexGrow: 1,
    flexBasis: 96,
  },
  statCard: {
    // Cards wrap onto a new row when a narrow screen or a large font needs the room.
    flexGrow: 1,
    flexBasis: 96,
    minHeight: 90,
    padding: commonTokens.spacing.sm,
    borderRadius: commonTokens.borderRadius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  achievementsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: commonTokens.spacing.sm,
    marginBottom: commonTokens.spacing.xl,
  },
  achievementBadge: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 96,
    padding: commonTokens.spacing.md,
    borderRadius: commonTokens.borderRadius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  achievementIcon: {
    fontSize: 32,
    marginBottom: commonTokens.spacing.xs,
  },
  achievementLabel: {
    textAlign: "center",
  },
  clearButton: {
    minHeight: commonTokens.touchTarget.minimum,
    borderRadius: commonTokens.borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: commonTokens.spacing.sm,
  },
  clearButtonText: {
    ...commonTokens.typography.button,
    textAlign: "center",
  },
});

export default QuizStatsScreen;
