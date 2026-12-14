import React from "react";
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Share } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRoute, useNavigation } from "@react-navigation/native";
import type { StackNavigationProp } from "@react-navigation/stack";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import Animated from "react-native-reanimated";
import LottieView from "lottie-react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme, type ThemeContextType } from "../../context/ThemeContext";

import { commonTokens, motion } from "../../theme/tokens";
import { useMotion } from "../../hooks/useMotion";
import { useScreenActive } from "../../hooks/useScreenActive";
import { triggerLightHaptic, triggerMediumHaptic } from "../../utils/haptics";
import { AnimatedNumber } from "../../src/components/ui/AnimatedNumber";
import { ProgressRing } from "../../src/components/ui/ProgressRing";
import { ContentContainer } from "../../src/components/ContentContainer";
import { Button } from "../../src/components/ui/Button";
import { Card } from "../../src/components/ui/Card";
import { logger } from "../../utils/logger";
import type { QuizResultsParams, RootStackParamList } from "../../types/navigation";
import CONFETTI from "../../assets/animations/confetti.json";

/** A score of at least this share of correct answers is worth a celebration. */
const CELEBRATE_FROM_PERCENT = 80;

/** Plays the animation in the `celebrate` budget, whatever its authored length. */
const CONFETTI_SPEED =
  (CONFETTI.op - CONFETTI.ip) / CONFETTI.fr / (motion.duration.celebrate / 1000) || 1;

const RING_SIZE = 204;
const RING_STROKE = 10;
const BADGE_SIZE = 168;

/** A static 170deg fade, done by 60% of the height (preview `.result`). */
const BACKDROP_START = { x: 0.41, y: 0 };
const BACKDROP_END = { x: 0.59, y: 1 };
const BACKDROP_LOCATIONS = [0, 0.6] as const;

const formatPercent = (n: number) => `${Math.round(n)}%`;

export function QuizResultsScreen() {
  const route = useRoute();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { score, questions, countryQuiz, isNewBest = false } = route.params as QuizResultsParams;
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { reduced, entering } = useMotion();
  const active = useScreenActive();

  // No questions means no score; dividing by zero would put NaN in the ring.
  const scorePercentage = questions.length ? Math.round((score / questions.length) * 100) : 0;
  const correctCount = score;
  const incorrectCount = questions.filter(
    (q) => q.selectedAnswer && q.selectedAnswer !== q.answer,
  ).length;
  const skippedCount = questions.filter((q) => !q.selectedAnswer).length;

  // The confetti is the one climax of this screen. It plays once, only for a
  // good score or a new best, and never under reduced motion; leaving the
  // screen ends it for good.
  const celebrate = scorePercentage >= CELEBRATE_FROM_PERCENT || isNewBest;
  const [confettiDone, setConfettiDone] = React.useState(false);
  React.useEffect(() => {
    if (!active) {
      setConfettiDone(true);
    }
  }, [active]);
  const showConfetti = celebrate && !reduced && !confettiDone;

  const handlePlayAgain = () => {
    void triggerMediumHaptic();
    navigation.replace("Quiz", countryQuiz ? { countryQuiz } : undefined);
  };

  const handleShareScore = async () => {
    void triggerMediumHaptic();
    try {
      await Share.share({
        message: t("quizShareMessage", {
          score: scorePercentage,
          defaultValue: `I scored ${scorePercentage}% on World Explorer Quiz!`,
        }),
        title: t("quizShareTitle", { defaultValue: "My Quiz Score" }),
      });
    } catch (error) {
      logger.warn("Failed to share quiz score", {
        context: "QuizResultsScreen",
        timestamp: new Date().toISOString(),
        metadata: {
          score: scorePercentage,
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  };

  const styles = createStyles(theme);

  return (
    <View style={styles.root}>
      {/* No ambient motion here: the confetti is the only thing that moves behind the score. */}
      <LinearGradient
        testID="results-backdrop"
        colors={[theme.backdrop.a, theme.colors.background]}
        locations={BACKDROP_LOCATIONS}
        start={BACKDROP_START}
        end={BACKDROP_END}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <SafeAreaView testID="results-safe-area" style={styles.safeArea}>
        {/* Confetti: the single climax of the screen */}
        {showConfetti ? (
          <View
            style={styles.confetti}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <LottieView
              testID="results-confetti"
              source={CONFETTI}
              autoPlay
              loop={false}
              speed={CONFETTI_SPEED}
              onAnimationFinish={() => setConfettiDone(true)}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}

        <ContentContainer>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <Text style={styles.topBarTitle}>
              {t("quizComplete", { defaultValue: "Quiz Complete!" })}
            </Text>
            <TouchableOpacity
              onPress={() => {
                void triggerLightHaptic();
                navigation.replace("Home");
              }}
              accessibilityRole="button"
              accessibilityLabel={t("a11yCloseResults")}
              style={styles.closeButton}
            >
              <MaterialCommunityIcons name="close" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            testID="results-scroll"
            style={styles.container}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Score ring: the percentage counts up while the ring fills */}
            <Animated.View style={styles.badgeContainer} entering={entering(0)}>
              <ProgressRing
                size={RING_SIZE}
                strokeWidth={RING_STROKE}
                progress={scorePercentage / 100}
                color={theme.colors.successFill}
                accessibilityLabel={t("quizScoreRing", {
                  percent: scorePercentage,
                  score,
                  total: questions.length,
                })}
              >
                <View testID="score-badge" style={styles.scoreBadge}>
                  <AnimatedNumber
                    value={scorePercentage}
                    format={formatPercent}
                    style={styles.scorePercentage}
                    maxFontSizeMultiplier={1.2}
                  />
                  <Text style={styles.scoreLabel} maxFontSizeMultiplier={1.2}>
                    {t("quizCorrect", { defaultValue: "Correct" })}
                  </Text>
                </View>
              </ProgressRing>
              {isNewBest ? (
                <View
                  testID="new-best"
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={t("quizNewBest")}
                  style={styles.newBest}
                >
                  <MaterialCommunityIcons name="trophy" size={16} color={theme.colors.onAccent} />
                  <Text style={styles.newBestText}>{t("quizNewBest")}</Text>
                </View>
              ) : null}
            </Animated.View>

            {/* Performance Message */}
            <Animated.View entering={entering(1)} style={styles.performanceSection}>
              <Text style={styles.performanceTitle}>
                {t("quizYouGot", {
                  score: scorePercentage,
                  defaultValue: `You got ${scorePercentage}% correct!`,
                })}
              </Text>
              <View style={styles.progressBarContainer}>
                <View style={styles.progressBarBackground}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${scorePercentage}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.scoreText}>
                  {score}/{questions.length} {t("quizQuestions", { defaultValue: "Questions" })}
                </Text>
              </View>
            </Animated.View>

            {/* Breakdown Cards */}
            <Animated.View entering={entering(2)} style={styles.breakdownContainer}>
              <Text style={styles.breakdownTitle}>
                {t("quizBreakdown", { defaultValue: "Breakdown" })}
              </Text>
              <View style={styles.cardsGrid}>
                {/* Correct Card */}
                <Card style={styles.breakdownCard}>
                  <View style={styles.cardContent}>
                    <View
                      testID="result-icon-correct"
                      style={[styles.cardIcon, { backgroundColor: theme.colors.successStrong }]}
                    >
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={24}
                        color={theme.colors.onAccent}
                      />
                    </View>
                    <View style={styles.cardTextContainer}>
                      <Text style={styles.cardNumber}>{correctCount}</Text>
                      <Text style={styles.cardLabel}>
                        {t("quizCorrect", { defaultValue: "Correct" })}
                      </Text>
                    </View>
                  </View>
                </Card>

                {/* Incorrect Card */}
                <Card style={styles.breakdownCard}>
                  <View style={styles.cardContent}>
                    <View
                      testID="result-icon-incorrect"
                      style={[styles.cardIcon, { backgroundColor: theme.colors.errorStrong }]}
                    >
                      <MaterialCommunityIcons
                        name="close-circle"
                        size={24}
                        color={theme.colors.onAccent}
                      />
                    </View>
                    <View style={styles.cardTextContainer}>
                      <Text style={styles.cardNumber}>{incorrectCount}</Text>
                      <Text style={styles.cardLabel}>
                        {t("quizIncorrect", { defaultValue: "Incorrect" })}
                      </Text>
                    </View>
                  </View>
                </Card>

                {/* Skipped Card */}
                <Card style={styles.breakdownCard}>
                  <View style={styles.cardContent}>
                    <View
                      testID="result-icon-skipped"
                      style={[styles.cardIcon, { backgroundColor: theme.colors.warningStrong }]}
                    >
                      <MaterialCommunityIcons
                        name="skip-next-circle"
                        size={24}
                        color={theme.colors.onAccent}
                      />
                    </View>
                    <View style={styles.cardTextContainer}>
                      <Text style={styles.cardNumber}>{skippedCount}</Text>
                      <Text style={styles.cardLabel}>
                        {t("quizSkipped", { defaultValue: "Skipped" })}
                      </Text>
                    </View>
                  </View>
                </Card>
              </View>
            </Animated.View>

            {/* Action Buttons */}
            <Animated.View entering={entering(3)} style={styles.actionsContainer}>
              <Button
                label={t("quizPlayAgain", { defaultValue: "Play Again" })}
                onPress={handlePlayAgain}
                accessibilityLabel={t("quizPlayAgain", { defaultValue: "Play Again" })}
                variant="filled"
                style={styles.primaryButton}
              />
              <Button
                label={t("quizShareScore", { defaultValue: "Share Score" })}
                onPress={handleShareScore}
                accessibilityLabel={t("quizShareScore", { defaultValue: "Share Score" })}
                variant="outlined"
                style={styles.secondaryButton}
              />
            </Animated.View>

            {/* Floating Navigation Bar Placeholder */}
            <View style={styles.navigationBarPlaceholder} />
          </ScrollView>
        </ContentContainer>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (theme: ThemeContextType["theme"]) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    safeArea: {
      flex: 1,
    },
    confetti: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 400,
      zIndex: 100,
      pointerEvents: "none",
    },
    topBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: commonTokens.spacing.lg,
      paddingVertical: commonTokens.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    topBarTitle: {
      fontSize: commonTokens.typography.displayMd.fontSize,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      color: theme.colors.text,
      fontWeight: "700",
    },
    closeButton: {
      width: commonTokens.touchTarget.minimum,
      height: commonTokens.touchTarget.minimum,
      borderRadius: commonTokens.borderRadius.full,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
    },
    container: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: commonTokens.spacing.lg,
      paddingBottom: commonTokens.spacing.xl,
    },
    badgeContainer: {
      alignItems: "center",
      marginTop: commonTokens.spacing.xl,
      marginBottom: commonTokens.spacing.xl,
    },
    scoreBadge: {
      width: BADGE_SIZE,
      height: BADGE_SIZE,
      borderRadius: BADGE_SIZE / 2,
      backgroundColor: theme.colors.primaryFill,
      justifyContent: "center",
      alignItems: "center",
      ...theme.shadows.lg,
    },
    scorePercentage: {
      fontSize: 48,
      fontFamily: commonTokens.typography.displayMd.fontFamily,
      color: theme.colors.onFill,
      fontWeight: "700",
    },
    scoreLabel: {
      fontSize: commonTokens.typography.bodyMd.fontSize,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      color: theme.colors.onFill,
      marginTop: commonTokens.spacing.xs,
    },
    newBest: {
      flexDirection: "row",
      alignItems: "center",
      gap: commonTokens.spacing.xs,
      marginTop: commonTokens.spacing.md,
      paddingVertical: commonTokens.spacing.xs,
      paddingHorizontal: commonTokens.spacing.md,
      borderRadius: commonTokens.borderRadius.full,
      backgroundColor: theme.colors.warningStrong,
    },
    newBestText: {
      fontSize: commonTokens.typography.bodySm.fontSize,
      fontFamily: commonTokens.typography.bodySm.fontFamily,
      color: theme.colors.onAccent,
      fontWeight: "700",
    },
    performanceSection: {
      marginBottom: commonTokens.spacing.xl,
    },
    performanceTitle: {
      fontSize: commonTokens.typography.displaySm.fontSize,
      fontFamily: commonTokens.typography.displaySm.fontFamily,
      color: theme.colors.text,
      fontWeight: "700",
      marginBottom: commonTokens.spacing.md,
      textAlign: "center",
    },
    progressBarContainer: {
      gap: commonTokens.spacing.md,
    },
    progressBarBackground: {
      height: 12,
      borderRadius: commonTokens.borderRadius.full,
      backgroundColor: theme.colors.surface,
      overflow: "hidden",
      ...theme.shadows.sm,
    },
    progressBarFill: {
      height: "100%",
      borderRadius: commonTokens.borderRadius.full,
      backgroundColor: theme.colors.primary,
    },
    scoreText: {
      fontSize: commonTokens.typography.bodyMd.fontSize,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      color: theme.colors.textSubtle,
      textAlign: "center",
    },
    breakdownContainer: {
      marginBottom: commonTokens.spacing.xl,
    },
    breakdownTitle: {
      fontSize: commonTokens.typography.titleLg.fontSize,
      fontFamily: commonTokens.typography.titleLg.fontFamily,
      color: theme.colors.text,
      fontWeight: "700",
      marginBottom: commonTokens.spacing.md,
    },
    cardsGrid: {
      gap: commonTokens.spacing.md,
    },
    breakdownCard: {
      marginBottom: 0,
    },
    cardContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: commonTokens.spacing.md,
    },
    cardIcon: {
      width: 50,
      height: 50,
      borderRadius: commonTokens.borderRadius.lg,
      justifyContent: "center",
      alignItems: "center",
    },
    cardTextContainer: {
      flex: 1,
    },
    cardNumber: {
      fontSize: commonTokens.typography.displaySm.fontSize,
      fontFamily: commonTokens.typography.displaySm.fontFamily,
      color: theme.colors.text,
      fontWeight: "700",
    },
    cardLabel: {
      fontSize: commonTokens.typography.bodyMd.fontSize,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      color: theme.colors.textSubtle,
      marginTop: commonTokens.spacing.xs,
    },
    actionsContainer: {
      gap: commonTokens.spacing.md,
      marginTop: commonTokens.spacing.lg,
    },
    primaryButton: {
      width: "100%",
    },
    secondaryButton: {
      width: "100%",
    },
    navigationBarPlaceholder: {
      height: commonTokens.spacing.xxl,
      marginTop: commonTokens.spacing.lg,
    },
  });

export default QuizResultsScreen;
