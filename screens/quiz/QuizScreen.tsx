import React from "react";
import {
  View,
  ScrollView,
  Text,
  Image,
  Pressable,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { useTranslation } from "react-i18next";
import type { StackScreenProps } from "@react-navigation/stack";

import { useTheme } from "../../context/ThemeContext";
import { commonTokens, spacing } from "../../theme/tokens";
import { TopBar } from "../../src/components/Navigation/TopBar";
import { goBackOrHome } from "../../src/components/ui/BackButton";
import { ProgressBar } from "../../src/components/ui/ProgressBar";
import { QuestionCard } from "../../src/components/ui/QuestionCard";
import { AnswerMotion, type AnswerMotionKind } from "../../src/components/ui/AnswerMotion";
import { ComboBadge } from "../../src/components/ui/ComboBadge";
import { Button } from "../../src/components/ui/Button";
import { Skeleton } from "../../src/components/ui/Skeleton";
import { useNavBarInset } from "../../hooks/useNavBarInset";
import { useMarkQuizInProgress } from "../../hooks/useQuizInProgress";
import { useScreenFocused } from "../../hooks/useScreenActive";
import { ScreenBackground } from "../../src/components/ScreenBackground";
import { ContentContainer } from "../../src/components/ContentContainer";
import AdBanner from "../../src/components/AdBanner";
import { FLAG_ASSETS } from "../../utils/flagAssets";
import { getCountryByCode } from "../../utils/countries";
import { triggerErrorHaptic, triggerSuccessHaptic } from "../../utils/haptics";
import { logger } from "../../utils/logger";
import { useQuizHistory } from "../../context/QuizHistoryContext";
import { useQuizDifficulty } from "../../src/hooks/useQuizDifficulty";
import type { Difficulty } from "../../utils/quizDifficulty";
import type { QuizQuestion, RootStackParamList } from "../../types/navigation";
import { getQuestionText } from "../../utils/quizQuestionText";
import { getAnswerColors, getAnswerState, type AnswerState } from "./answerColors";

const { answerQuestion, countCorrectAnswers, getScoreMessageKey } = require("./quizSession");

type QuizScreenProps = StackScreenProps<RootStackParamList, "Quiz">;

/** The routes of the floating navigation bar. */

/** Size of a flag offered as an answer. */
const QUIZ_OPTION_SKELETONS = ["a", "b", "c", "d"];
const OPTION_FLAG_WIDTH = 96;
const OPTION_FLAG_HEIGHT = 64;
const QUESTION_SKELETON_HEIGHT = 160;

const getCountryFlag = (countryCode: string) => {
  const flagPath = getCountryByCode(countryCode)?.flagPath;
  return flagPath ? FLAG_ASSETS[flagPath] : undefined;
};

/** The image of a "flag" question, found from the asked country. */
const getFlagSource = ({ type, params }: QuizQuestion) =>
  type === "flag" ? getCountryFlag(params.countryCode) : undefined;

/** Only the pressed option moves: it pulses when right and shakes when wrong. */
const getFeedbackKind = (state: AnswerState): AnswerMotionKind =>
  state === "selectedCorrect" ? "pulse" : state === "selectedWrong" ? "shake" : null;

/** A, B, C, D, E, ... */
const getLetter = (index: number) => String.fromCharCode(65 + index);

const QuizContent = ({ route, navigation }: QuizScreenProps) => {
  const [currentQuestion, setCurrentQuestion] = React.useState(0);
  const [questions, setQuestions] = React.useState<QuizQuestion[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedAnswer, setSelectedAnswer] = React.useState<string | null>(null);
  /** Correct answers in a row, reset by a wrong answer and by every new run. */
  const [combo, setCombo] = React.useState(0);
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const {
    startQuiz,
    startCountryQuiz,
    selectedDifficulty,
    questions: difficultyQuestions,
    hasFailed,
    resetQuiz,
  } = useQuizDifficulty();
  const practiceQuestions = route.params?.practiceQuestions;
  // Set when the quiz is about one country (daily challenge): no difficulty choice.
  const countryQuiz = route.params?.countryQuiz;
  const localStyles = React.useMemo(() => createLocalStyles(theme), [theme]);
  const { addQuizSession, getStats, isLoading: historyLoading } = useQuizHistory();
  const quizStartTimeRef = React.useRef<number | null>(null);
  const hasRecordedRef = React.useRef(false);
  /** Whether the finished run beat every earlier one; read when opening the results. */
  const isNewBestRef = React.useRef(false);
  /**
   * Set synchronously on the first press of a question: state would still read
   * "unanswered" for a second press that lands before the next render.
   */
  const answeredRef = React.useRef(false);
  /** A run finished while the stored history was still loading waits for it. */
  const pendingRunRef = React.useRef<{ score: number; finishedAt: number } | null>(null);

  /** Each run of the quiz is timed and recorded in the history on its own. */
  const beginRun = () => {
    quizStartTimeRef.current = Date.now();
    hasRecordedRef.current = false;
    isNewBestRef.current = false;
    pendingRunRef.current = null;
    answeredRef.current = false;
    setCombo(0);
  };

  React.useEffect(() => {
    if (practiceQuestions?.length) {
      beginRun();
      setQuestions(
        practiceQuestions.map(
          ({ selectedAnswer: _selectedAnswer, isCorrect: _isCorrect, ...question }) => ({
            ...question,
            difficulty: getDifficultyForQuestion(question),
          }),
        ),
      );
      setLoading(false);
      return undefined;
    }

    // Fresh quiz: stop loading immediately and show the difficulty selector.
    // Question generation is triggered by the user picking a difficulty
    // below, which is synced in from `useQuizDifficulty` in the next effect.
    setLoading(false);
    return undefined;
  }, [practiceQuestions]);

  // Sync the questions generated by `useQuizDifficulty` (triggered by
  // `startQuiz`) into local state once the user selects a difficulty.
  React.useEffect(() => {
    if (!practiceQuestions?.length && difficultyQuestions.length) {
      beginRun();
      setQuestions(difficultyQuestions);
      setCurrentQuestion(0);
      setSelectedAnswer(null);
    }
  }, [difficultyQuestions, practiceQuestions]);

  // A country quiz starts by itself. `startCountryQuiz` isn't referentially
  // stable, so only the country is a dependency.
  React.useEffect(() => {
    if (countryQuiz) {
      startCountryQuiz(countryQuiz);
    }
  }, [countryQuiz]);

  const restartQuiz = () => {
    // A practice quiz replays the same questions, so no effect would do this.
    beginRun();
    setCurrentQuestion(0);
    setSelectedAnswer(null);
    // The same questions come back unanswered: no stale answer or verdict may survive.
    setQuestions((previous) =>
      previous.map(({ selectedAnswer: _selected, isCorrect: _correct, ...question }) => question),
    );
    if (countryQuiz) {
      startCountryQuiz(countryQuiz);
    } else {
      startQuiz(selectedDifficulty);
    }
  };

  const getDifficultyForQuestion = (question: QuizQuestion): "easy" | "medium" | "hard" => {
    // Derive difficulty from question type
    // flag questions are easier, capital questions are harder
    switch (question.type) {
      case "flag":
        return "easy";
      case "capital":
        return "hard";
      case "country":
      default:
        return "medium";
    }
  };

  /** Compares the run with the earlier history, then adds it to the history. */
  const commitSession = (score: number, finishedAt: number) => {
    // Compared with the history as it was before this run is added to it. With
    // no earlier run there is nothing to beat.
    const { bestScore, totalQuizzes } = getStats();
    isNewBestRef.current =
      totalQuizzes > 0 &&
      questions.length > 0 &&
      Math.round((score / questions.length) * 100) > bestScore;

    addQuizSession({
      timestamp: finishedAt,
      difficulty: practiceQuestions?.length ? "medium" : selectedDifficulty,
      score,
      total: questions.length,
      timeTaken: quizStartTimeRef.current
        ? Math.round((finishedAt - quizStartTimeRef.current) / 1000)
        : 0,
    }).catch((error) => {
      logger.error("Failed to save quiz session", {
        context: "QuizScreen",
        timestamp: new Date().toISOString(),
        metadata: { error: String(error) },
      });
    });
  };

  const recordSession = (score: number) => {
    if (hasRecordedRef.current) {
      return;
    }
    hasRecordedRef.current = true;

    const finishedAt = Date.now();
    if (historyLoading) {
      // The history is not known yet, so "new best" cannot be judged.
      pendingRunRef.current = { score, finishedAt };
      return;
    }
    commitSession(score, finishedAt);
  };

  React.useEffect(() => {
    if (!historyLoading && pendingRunRef.current) {
      const { score, finishedAt } = pendingRunRef.current;
      pendingRunRef.current = null;
      commitSession(score, finishedAt);
    }
    // Runs when the history finishes loading; commitSession reads that render's state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyLoading]);

  const handleAnswer = (answer: string) => {
    if (answeredRef.current || selectedAnswer) {
      return;
    }
    answeredRef.current = true;

    const isCorrect = answer === questions[currentQuestion].answer;
    // One haptic per answer, telling right from wrong.
    void (isCorrect ? triggerSuccessHaptic() : triggerErrorHaptic());
    setCombo((previous) => (isCorrect ? previous + 1 : 0));

    setSelectedAnswer(answer);
    const answered = questions.map((question, index) =>
      index === currentQuestion
        ? { ...answerQuestion(question, answer), difficulty: question.difficulty }
        : question,
    );
    setQuestions(answered);

    // Recorded on the last answer, so leaving the score view cannot lose it.
    if (currentQuestion + 1 === questions.length) {
      recordSession(countCorrectAnswers(answered));
    }
  };

  const handleNextQuestion = () => {
    // A second press before the re-render would skip a question.
    if (!answeredRef.current) {
      return;
    }
    answeredRef.current = false;
    setSelectedAnswer(null);
    setCurrentQuestion((prev) => prev + 1);
  };

  // A question is on screen: not the selector, the error state or the score.
  const isAnswering = !hasFailed && currentQuestion < questions.length;
  const isFocused = useScreenFocused();
  useMarkQuizInProgress(isAnswering && isFocused);
  // The nav bar is hidden meanwhile, so nothing is reserved for it.
  const navBarInset = useNavBarInset(isAnswering);

  const answeredQuestion = questions[currentQuestion];
  /** Flag options are country codes, which must not be shown or read out. */
  const getOptionLabel = (option: string) =>
    answeredQuestion.type === "countryFlag"
      ? t("quizFlagOption", { letter: getLetter(answeredQuestion.options.indexOf(option)) })
      : option;
  const hasAnsweredCurrentQuestion = Boolean(selectedAnswer);
  const score = countCorrectAnswers(questions);
  const progress = currentQuestion / Math.max(questions.length, 1);

  if (loading) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenBackground gradient="map" />
        <View
          testID="quiz-skeleton"
          accessible
          accessibilityLabel={t("loading")}
          accessibilityLiveRegion="polite"
          style={{ flex: 1, padding: spacing.md, gap: spacing.sm, justifyContent: "center" }}
        >
          <Skeleton height={QUESTION_SKELETON_HEIGHT} radius={commonTokens.borderRadius.xl} />
          {QUIZ_OPTION_SKELETONS.map((key) => (
            <Skeleton key={key} height={commonTokens.touchTarget.minimum + spacing.md} />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground gradient="map" />
      <View testID="quiz-layout" style={{ flex: 1, paddingBottom: navBarInset }}>
        {/* Top Bar */}
        <TopBar showBack onBackPress={() => goBackOrHome(navigation)} />

        <ContentContainer>
          {/* Progress Bar */}
          <View style={{ paddingHorizontal: commonTokens.spacing.lg }}>
            <ProgressBar
              testID="quiz-progress"
              progress={progress}
              color={theme.colors.buttonStrong}
              gradient={[theme.colors.buttonStrong, theme.colors.successFill]}
            />
          </View>

          {/* Generation failed: explain and offer a retry instead of a blank screen */}
          {hasFailed && (
            <View style={localStyles.errorState}>
              {/* Only the message is grouped, so the retry button stays focusable. */}
              <View
                accessible
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                accessibilityLabel={`${t("quizUnavailableTitle")}. ${t("quizUnavailableMessage")}`}
                style={localStyles.errorText}
              >
                <Text style={localStyles.difficultyTitle}>{t("quizUnavailableTitle")}</Text>
                <Text style={localStyles.errorMessage}>{t("quizUnavailableMessage")}</Text>
              </View>
              <Button
                label={t("quizTryAgain")}
                accessibilityLabel={t("quizTryAgain")}
                onPress={restartQuiz}
              />
              <Button
                label={t("quizChooseDifficulty")}
                accessibilityLabel={t("quizChooseDifficulty")}
                variant="outlined"
                onPress={() => {
                  if (countryQuiz) {
                    // Clearing the params leaves the country quiz.
                    navigation.navigate("Quiz", undefined);
                    return;
                  }
                  setCurrentQuestion(0);
                  setSelectedAnswer(null);
                  setCombo(0);
                  setQuestions([]);
                  resetQuiz();
                }}
              />
            </View>
          )}

          {/* Difficulty Selector */}
          {!countryQuiz && !hasFailed && !questions.length && (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{
                flexGrow: 1,
                paddingBottom: 100,
                justifyContent: "center",
                alignItems: "center",
              }}
              scrollEventThrottle={16}
            >
              <View style={localStyles.difficultySelector}>
                <Text style={localStyles.selectorTitle} accessibilityRole="header">
                  {t("selectDifficulty")}
                </Text>
                {(["easy", "medium", "hard"] as Difficulty[]).map((diff) => {
                  const isActive = selectedDifficulty === diff;
                  return (
                    <TouchableOpacity
                      key={diff}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={t(`difficulty_${diff}`)}
                      style={[
                        localStyles.difficultyButton,
                        isActive && localStyles.difficultyButtonActive,
                      ]}
                      onPress={() => startQuiz(diff)}
                    >
                      <Text
                        style={[
                          localStyles.difficultyButtonText,
                          isActive && localStyles.difficultyButtonTextActive,
                        ]}
                      >
                        {t(`difficulty_${diff}`)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {getStats().totalQuizzes > 0 && (
                  <Button
                    label={t("quizStatistics")}
                    accessibilityLabel={t("quizStatistics")}
                    accessibilityHint={t("a11yViewQuizStats")}
                    variant="outlined"
                    onPress={() => navigation.navigate("QuizStats")}
                  />
                )}
              </View>
            </ScrollView>
          )}

          {/* Content */}
          {hasFailed || questions.length === 0 ? null : currentQuestion < questions.length ? (
            <ScrollView
              style={{ flex: 1 }}
              // No `alignItems` here: it would shrink-wrap the answer rows and
              // leave the `flex: 1` answer buttons with zero width for their labels.
              contentContainerStyle={{
                padding: commonTokens.spacing.lg,
                flexGrow: 1,
                justifyContent: "center",
              }}
              scrollEventThrottle={16}
            >
              <ComboBadge count={combo} />

              {/* Question Card */}
              <QuestionCard
                question={getQuestionText(answeredQuestion, t, i18n.language)}
                questionType={answeredQuestion.type}
                difficulty={answeredQuestion.difficulty || "medium"}
                flagSource={getFlagSource(answeredQuestion)}
              />

              {/* Answer Buttons */}
              <View
                style={{
                  gap: commonTokens.spacing.md,
                  marginBottom: commonTokens.spacing.lg,
                }}
              >
                {answeredQuestion.options.map((option: string, index: number) => {
                  const letter = getLetter(index);
                  const flagSource =
                    answeredQuestion.type === "countryFlag" ? getCountryFlag(option) : undefined;
                  const colors = getAnswerColors(
                    theme.colors,
                    getAnswerState(option, answeredQuestion.answer, selectedAnswer),
                  );

                  return (
                    <View
                      key={index}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: commonTokens.spacing.md,
                      }}
                    >
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          backgroundColor: colors.badgeBackground,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <Text
                          testID={`quiz-answer-letter-${index}`}
                          style={{
                            fontSize: commonTokens.typography.titleLg.fontSize,
                            fontFamily: commonTokens.typography.titleLg.fontFamily,
                            fontWeight: "700",
                            color: colors.badgeText,
                          }}
                        >
                          {letter}
                        </Text>
                      </View>
                      <AnswerMotion
                        style={{ flex: 1 }}
                        kind={getFeedbackKind(
                          getAnswerState(option, answeredQuestion.answer, selectedAnswer),
                        )}
                      >
                        <Pressable
                          testID={`quiz-answer-option-${index}`}
                          onPress={() => handleAnswer(option)}
                          disabled={hasAnsweredCurrentQuestion}
                          accessibilityRole="button"
                          accessibilityLabel={getOptionLabel(option)}
                          accessibilityState={{
                            disabled: hasAnsweredCurrentQuestion,
                            selected: selectedAnswer === option,
                          }}
                          style={({ pressed }) => ({
                            minHeight: 48,
                            paddingVertical: commonTokens.spacing.sm,
                            borderRadius: commonTokens.borderRadius.md,
                            backgroundColor: colors.background,
                            borderWidth: 2,
                            borderColor: colors.border,
                            justifyContent: "center",
                            paddingHorizontal: commonTokens.spacing.md,
                            opacity: pressed ? 0.8 : 1,
                          })}
                        >
                          {flagSource ? (
                            <Image
                              source={flagSource}
                              style={localStyles.optionFlag}
                              resizeMode="contain"
                            />
                          ) : (
                            <Text
                              style={{
                                ...commonTokens.typography.button,
                                color: colors.text,
                              }}
                            >
                              {option}
                            </Text>
                          )}
                        </Pressable>
                      </AnswerMotion>
                    </View>
                  );
                })}
              </View>

              {/* Feedback and Next Button */}
              {hasAnsweredCurrentQuestion && (
                <View
                  testID="quiz-feedback"
                  style={{
                    backgroundColor: answeredQuestion.isCorrect
                      ? theme.colors.successBg
                      : theme.colors.errorBg,
                    borderRadius: commonTokens.borderRadius.lg,
                    padding: commonTokens.spacing.lg,
                    marginBottom: commonTokens.spacing.lg,
                    borderLeftWidth: 4,
                    borderLeftColor: answeredQuestion.isCorrect
                      ? theme.colors.successFill
                      : theme.colors.error,
                  }}
                >
                  <Text
                    style={{
                      fontSize: commonTokens.typography.titleMd.fontSize,
                      fontFamily: commonTokens.typography.titleMd.fontFamily,
                      fontWeight: "600",
                      color: theme.colors.text,
                      marginBottom: commonTokens.spacing.md,
                    }}
                  >
                    {answeredQuestion.isCorrect ? t("quizAnswerCorrect") : t("quizAnswerIncorrect")}
                  </Text>

                  <Text
                    style={{
                      fontSize: commonTokens.typography.bodyMd.fontSize,
                      fontFamily: commonTokens.typography.bodyMd.fontFamily,
                      color: theme.colors.text,
                      marginBottom: commonTokens.spacing.sm,
                    }}
                  >
                    {t("quizYourAnswer")}: {selectedAnswer && getOptionLabel(selectedAnswer)}
                  </Text>

                  {!answeredQuestion.isCorrect && (
                    <Text
                      style={{
                        fontSize: commonTokens.typography.bodyMd.fontSize,
                        fontFamily: commonTokens.typography.bodyMd.fontFamily,
                        color: theme.colors.text,
                        marginBottom: commonTokens.spacing.md,
                      }}
                    >
                      {t("quizCorrectAnswer")}: {getOptionLabel(answeredQuestion.answer)}
                    </Text>
                  )}

                  <Button
                    label={
                      currentQuestion + 1 === questions.length
                        ? t("quizFinish")
                        : t("quizNextQuestion")
                    }
                    onPress={handleNextQuestion}
                    accessibilityLabel={
                      currentQuestion + 1 === questions.length
                        ? t("quizFinish")
                        : t("quizNextQuestion")
                    }
                  />
                </View>
              )}

              {/* Question Progress */}
              <Text
                testID="question-progress"
                style={{
                  fontSize: commonTokens.typography.bodyMd.fontSize,
                  fontFamily: commonTokens.typography.bodyMd.fontFamily,
                  color: theme.colors.textSubtle,
                  textAlign: "center",
                  marginTop: commonTokens.spacing.md,
                }}
              >
                {t("questionProgress", {
                  current: currentQuestion + 1,
                  total: questions.length,
                })}
              </Text>
            </ScrollView>
          ) : (
            /* Quiz Complete Screen */
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{
                padding: commonTokens.spacing.lg,
                paddingBottom: 100,
                justifyContent: "center",
              }}
            >
              <View style={{ alignItems: "center", gap: commonTokens.spacing.lg }}>
                <Text
                  accessibilityRole="header"
                  style={{
                    fontSize: commonTokens.typography.displayMd.fontSize,
                    fontFamily: commonTokens.typography.displayMd.fontFamily,
                    fontWeight: "700",
                    color: theme.colors.buttonStrong,
                    marginBottom: commonTokens.spacing.lg,
                  }}
                >
                  {t("quizScore")}
                </Text>

                <View
                  style={{
                    alignItems: "center",
                    backgroundColor: theme.colors.surface,
                    borderRadius: commonTokens.borderRadius.lg,
                    padding: commonTokens.spacing.xl,
                    width: "100%",
                    ...commonTokens.shadows.md,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 64,
                      fontFamily: commonTokens.typography.display.fontFamily,
                      fontWeight: "700",
                      color: theme.colors.primary,
                    }}
                  >
                    {score}/{questions.length}
                  </Text>

                  <Text
                    style={{
                      fontSize: commonTokens.typography.bodyLg.fontSize,
                      fontFamily: commonTokens.typography.bodyLg.fontFamily,
                      color: theme.colors.textSubtle,
                      marginTop: commonTokens.spacing.md,
                      textAlign: "center",
                    }}
                  >
                    {t(getScoreMessageKey(score, questions.length))}
                  </Text>
                </View>

                <View style={{ width: "100%", gap: commonTokens.spacing.md }}>
                  <Button
                    label={t("quizViewAnswers")}
                    accessibilityLabel={t("quizViewAnswers")}
                    onPress={() =>
                      navigation.navigate("QuizResults", {
                        score,
                        questions,
                        countryQuiz,
                        isNewBest: isNewBestRef.current,
                      })
                    }
                  />
                  <Button
                    label={t("quizTryAgain")}
                    accessibilityLabel={t("quizTryAgain")}
                    onPress={restartQuiz}
                    variant="outlined"
                  />
                </View>
              </View>
            </ScrollView>
          )}
        </ContentContainer>

        {/* Ad Banner: keeps a clear spacer above the nav bar while it shows */}
        <AdBanner bottomSpacing={isAnswering ? 0 : undefined} />
      </View>
    </View>
  );
};

const createLocalStyles = (theme: any) =>
  StyleSheet.create({
    errorState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: commonTokens.spacing.md,
      paddingHorizontal: commonTokens.spacing.lg,
      paddingBottom: 100,
    },
    errorText: {
      alignItems: "center",
      gap: commonTokens.spacing.sm,
    },
    errorMessage: {
      fontSize: commonTokens.typography.bodyMd.fontSize,
      fontFamily: commonTokens.typography.bodyMd.fontFamily,
      color: theme.colors.text,
      textAlign: "center",
    },
    optionFlag: {
      width: OPTION_FLAG_WIDTH,
      height: OPTION_FLAG_HEIGHT,
      alignSelf: "center",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
    },
    difficultySelector: {
      paddingHorizontal: commonTokens.spacing.lg,
      paddingTop: commonTokens.spacing.md,
      gap: commonTokens.spacing.sm,
      justifyContent: "center",
      alignItems: "center",
    },
    selectorTitle: {
      ...commonTokens.typography.displayMd,
      color: theme.colors.text,
      textAlign: "center",
      marginBottom: commonTokens.spacing.sm,
    },
    difficultyTitle: {
      fontSize: commonTokens.typography.titleMd.fontSize,
      fontFamily: commonTokens.typography.titleMd.fontFamily,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: commonTokens.spacing.xs,
    },
    difficultyButton: {
      minHeight: 48,
      borderRadius: commonTokens.borderRadius.md,
      borderWidth: 2,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: commonTokens.spacing.lg,
      paddingHorizontal: commonTokens.spacing.xl,
    },
    difficultyButtonActive: {
      borderColor: theme.colors.buttonStrong,
      backgroundColor: theme.colors.surfaceSubtle,
    },
    difficultyButtonText: {
      ...commonTokens.typography.button,
      textAlign: "center",
      color: theme.colors.text,
    },
    difficultyButtonTextActive: {
      color: theme.colors.buttonStrong,
    },
  });

/**
 * A change of country (e.g. the Quiz tab clearing the params while the screen
 * is open) starts the screen from scratch.
 */
const QuizScreen = (props: QuizScreenProps) => (
  <QuizContent key={props.route.params?.countryQuiz ?? "random"} {...props} />
);

export default QuizScreen;
