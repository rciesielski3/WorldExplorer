import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import QuizScreen from "../QuizScreen";
import * as Preferences from "../../../context/PreferencesContext";
import * as QuizHistory from "../../../context/QuizHistoryContext";
import { lightTheme, motion } from "../../../theme/tokens";
import * as QuizSession from "../quizSession";
import { getAnswerColors } from "../answerColors";
import { withTheme } from "../../../tests/renderWithTheme";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");
// Same behaviour, but a test can read what the screen scored.
jest.mock("../quizSession", () => {
  const actual = jest.requireActual("../quizSession");
  return { ...actual, countCorrectAnswers: jest.fn(actual.countCorrectAnswers) };
});

// Option 0 is always the right one, so a test picks right or wrong by index.
const practiceQuestions = ["DE", "FR", "IT", "ES"].map((countryCode, index) => ({
  type: "capital" as const,
  params: { countryCode },
  options: [`Right ${index}`, `Wrong ${index}a`, `Wrong ${index}b`],
  answer: `Right ${index}`,
}));

const navigate = jest.fn();

const quizTree = (params: object) =>
  withTheme(
    lightTheme,
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <NavigationContainer>
        <QuizScreen
          navigation={{ navigate } as never}
          route={{ key: "Quiz", name: "Quiz", params }}
        />
      </NavigationContainer>
    </SafeAreaProvider>,
  );

const renderQuiz = async (params: object = { practiceQuestions }) => {
  const screen = render(quizTree(params));
  await act(async () => {});
  return screen;
};

type Screen = Awaited<ReturnType<typeof renderQuiz>>;

const RIGHT = 0;
const WRONG = 1;

const answer = async (screen: Screen, index: number) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(`quiz-answer-option-${index}`));
  });
};
const next = async (screen: Screen) => {
  await act(async () => {
    fireEvent.press(screen.getByText(/Next question|Finish quiz/));
  });
};
const answerAndNext = async (screen: Screen, index: number) => {
  await answer(screen, index);
  await next(screen);
};
const fillOf = (screen: Screen, index: number) =>
  StyleSheet.flatten(screen.getByTestId(`quiz-answer-option-${index}`).props.style).backgroundColor;

beforeEach(() => {
  jest.clearAllMocks();
  (useReducedMotion as jest.Mock).mockReturnValue(false);
});

describe("QuizScreen answer feedback", () => {
  it("marks a correct answer with the success style, a pulse and the success haptic", async () => {
    const screen = await renderQuiz();
    await answer(screen, RIGHT);

    expect(fillOf(screen, RIGHT)).toBe(
      getAnswerColors(lightTheme.colors, "selectedCorrect").background,
    );
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
    expect(withTiming).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: motion.duration.micro }),
    );
    expect(withTiming).not.toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: motion.shake.duration }),
    );
  });

  it("marks a wrong answer with the error style, a shake, the error haptic and the right option", async () => {
    const screen = await renderQuiz();
    await answer(screen, WRONG);

    expect(fillOf(screen, WRONG)).toBe(
      getAnswerColors(lightTheme.colors, "selectedWrong").background,
    );
    expect(fillOf(screen, RIGHT)).toBe(getAnswerColors(lightTheme.colors, "correct").background);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
    expect(withTiming).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: motion.shake.duration }),
    );
  });

  it("gives the feedback once, however often the options are pressed", async () => {
    const screen = await renderQuiz();
    await answer(screen, WRONG);
    await answer(screen, RIGHT);

    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(fillOf(screen, RIGHT)).toBe(getAnswerColors(lightTheme.colors, "correct").background);
  });

  it("does not shake or pulse under reduced motion, but still shows the outcome", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderQuiz();
    await answer(screen, WRONG);

    expect(withTiming).not.toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: motion.shake.duration }),
    );
    expect(fillOf(screen, WRONG)).toBe(
      getAnswerColors(lightTheme.colors, "selectedWrong").background,
    );
    expect(screen.getByText("Not quite")).toBeTruthy();
    // Haptics are not motion: they still fire.
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
  });

  it("stops the feedback animation when the screen unmounts", async () => {
    const screen = await renderQuiz();
    await answer(screen, WRONG);
    (cancelAnimation as jest.Mock).mockClear();
    screen.unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("draws the progress bar with a gradient", async () => {
    const screen = await renderQuiz();
    const colors = within(screen.getByTestId("quiz-progress")).UNSAFE_getByType(LinearGradient)
      .props.colors;
    expect(colors).toEqual([lightTheme.colors.buttonStrong, lightTheme.colors.successFill]);
  });
});

describe("QuizScreen combo", () => {
  const combo = (screen: Screen) => screen.queryByTestId("combo-badge");

  it("stays hidden at one correct answer and shows from two in a row", async () => {
    const screen = await renderQuiz();
    expect(combo(screen)).toBeNull();

    await answerAndNext(screen, RIGHT);
    expect(combo(screen)).toBeNull();

    await answer(screen, RIGHT);
    expect(screen.getByText("×2 combo")).toBeTruthy();
    await next(screen);
    await answer(screen, RIGHT);
    expect(screen.getByText("×3 combo")).toBeTruthy();
  });

  it("resets to zero on a wrong answer and counts again from one", async () => {
    const screen = await renderQuiz();
    await answerAndNext(screen, RIGHT);
    await answerAndNext(screen, RIGHT);
    expect(screen.getByText("×2 combo")).toBeTruthy();

    await answer(screen, WRONG);
    expect(combo(screen)).toBeNull();
    await next(screen);

    await answer(screen, RIGHT);
    // One correct answer after the miss: still no badge.
    expect(combo(screen)).toBeNull();
  });

  it("starts from zero when the quiz is restarted", async () => {
    const screen = await renderQuiz();
    for (let i = 0; i < practiceQuestions.length - 1; i++) await answerAndNext(screen, RIGHT);
    await answer(screen, RIGHT);
    expect(screen.getByText("×4 combo")).toBeTruthy();
    await next(screen);

    await act(async () => {
      fireEvent.press(screen.getByText("Try again"));
    });
    expect(combo(screen)).toBeNull();
    await answer(screen, RIGHT);
    expect(combo(screen)).toBeNull();
  });

  it("clears the answers of the finished run when a practice quiz is restarted", async () => {
    const screen = await renderQuiz();
    for (let i = 0; i < practiceQuestions.length; i++) await answerAndNext(screen, RIGHT);
    const count = QuizSession.countCorrectAnswers as jest.Mock;
    count.mockClear();
    await act(async () => {
      fireEvent.press(screen.getByText("Try again"));
    });
    const restarted = count.mock.calls[count.mock.calls.length - 1][0] as Array<
      Record<string, unknown>
    >;
    expect(restarted).toHaveLength(practiceQuestions.length);
    for (const question of restarted) {
      expect(question.selectedAnswer).toBeUndefined();
      expect(question.isCorrect).toBeUndefined();
    }
  });

  it("is not carried into the results by a wrong last answer", async () => {
    const screen = await renderQuiz();
    await answerAndNext(screen, RIGHT);
    await answerAndNext(screen, RIGHT);
    await answerAndNext(screen, WRONG);
    await answer(screen, RIGHT);
    expect(combo(screen)).toBeNull();
  });
});

describe("QuizScreen quick repeated presses", () => {
  // Both presses run before React re-renders, so state-based guards see the old render.
  const pressTwice = async (screen: Screen, first: string, second: string) => {
    await act(async () => {
      fireEvent.press(screen.getByTestId(first));
      fireEvent.press(screen.getByTestId(second));
    });
  };

  it.each([
    ["the same option", "quiz-answer-option-0", "quiz-answer-option-0"],
    ["two different options", "quiz-answer-option-0", "quiz-answer-option-1"],
  ])("counts one answer when %s is pressed twice at once", async (_c, first, second) => {
    const screen = await renderQuiz();
    await pressTwice(screen, first, second);

    expect(screen.queryByTestId("combo-badge")).toBeNull();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    // The first press wins: option 0 is the right one.
    expect(fillOf(screen, RIGHT)).toBe(
      getAnswerColors(lightTheme.colors, "selectedCorrect").background,
    );
  });

  it("advances one question when Next is pressed twice at once", async () => {
    const screen = await renderQuiz();
    await answer(screen, RIGHT);
    await act(async () => {
      const next = screen.getByText("Next question");
      fireEvent.press(next);
      fireEvent.press(next);
    });
    expect(screen.getByText("Question 2 of 4")).toBeTruthy();
  });
});

describe("QuizScreen new best", () => {
  const finishAndOpenResults = async (
    history: { bestScore: number; totalQuizzes: number },
    wrongAnswers: number,
  ) => {
    jest.spyOn(QuizHistory, "useQuizHistory").mockReturnValue({
      addQuizSession: jest.fn().mockResolvedValue(undefined),
      getSessions: () => [],
      clearHistory: jest.fn().mockResolvedValue(undefined),
      isLoading: false,
      getStats: () => ({ ...history, currentStreak: 0, lastQuizDate: 0 }),
    });
    const screen = await renderQuiz();
    for (let i = 0; i < practiceQuestions.length; i++) {
      await answerAndNext(screen, i < wrongAnswers ? WRONG : RIGHT);
    }
    await act(async () => {
      fireEvent.press(screen.getByText("View answers"));
    });
    return navigate.mock.calls.pop()?.[1];
  };

  afterEach(() => jest.restoreAllMocks());

  // Four questions: no wrong answer is 100 %, one is 75 %.
  it.each([
    ["beats the best", { bestScore: 75, totalQuizzes: 3 }, 0, true],
    ["only equals the best", { bestScore: 100, totalQuizzes: 3 }, 0, false],
    ["falls short of the best", { bestScore: 100, totalQuizzes: 3 }, 1, false],
    ["is the first run ever", { bestScore: 0, totalQuizzes: 0 }, 0, false],
  ])("a run that %s", async (_case, history, wrongAnswers, expected) => {
    const params = await finishAndOpenResults(history, wrongAnswers);
    expect(params.isNewBest).toBe(expected);
  });
});

describe("QuizScreen new best while the history loads", () => {
  afterEach(() => jest.restoreAllMocks());

  const stub = (isLoading: boolean, bestScore: number, totalQuizzes: number) => {
    const addQuizSession = jest.fn().mockResolvedValue(undefined);
    jest.spyOn(QuizHistory, "useQuizHistory").mockReturnValue({
      addQuizSession,
      getSessions: () => [],
      clearHistory: jest.fn().mockResolvedValue(undefined),
      isLoading,
      getStats: () => ({ bestScore, totalQuizzes, currentStreak: 0, lastQuizDate: 0 }),
    });
    return addQuizSession;
  };

  it("judges the run against the loaded history once it is there", async () => {
    stub(true, 0, 0);
    const screen = await renderQuiz();
    for (let i = 0; i < practiceQuestions.length; i++) await answerAndNext(screen, RIGHT);
    const add = stub(false, 75, 3);
    screen.rerender(quizTree({ practiceQuestions }));
    await act(async () => {});

    expect(add).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.press(screen.getByText("View answers"));
    });
    expect(navigate.mock.calls.pop()?.[1].isNewBest).toBe(true);
  });

  it("drops the held run when the quiz is restarted before the history loaded", async () => {
    stub(true, 0, 0);
    const screen = await renderQuiz();
    for (let i = 0; i < practiceQuestions.length; i++) await answerAndNext(screen, RIGHT);
    await act(async () => {
      fireEvent.press(screen.getByText("Try again"));
    });
    const add = stub(false, 0, 0);
    screen.rerender(quizTree({ practiceQuestions }));
    await act(async () => {});
    expect(add).not.toHaveBeenCalled();
  });

  it("does not save the run before the history is loaded", async () => {
    const add = stub(true, 0, 0);
    const screen = await renderQuiz();
    for (let i = 0; i < practiceQuestions.length; i++) await answerAndNext(screen, RIGHT);
    expect(add).not.toHaveBeenCalled();
  });
});

describe("QuizScreen reduced motion, in-app flag and OS flag", () => {
  const setInAppReduced = () =>
    jest.spyOn(Preferences, "usePreferences").mockReturnValue({
      reduceMotion: true,
      hapticsEnabled: true,
      setReduceMotion: jest.fn().mockResolvedValue(undefined),
      setHapticsEnabled: jest.fn().mockResolvedValue(undefined),
      isLoaded: true,
    });
  const setOsReduced = () => (useReducedMotion as jest.Mock).mockReturnValue(true);

  // The progress bar also uses withTiming, so look only at the feedback durations.
  const expectNoFeedbackAnimation = () => {
    for (const duration of [motion.shake.duration, motion.duration.micro]) {
      expect(withTiming).not.toHaveBeenCalledWith(1, expect.objectContaining({ duration }));
    }
  };

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["in-app flag", setInAppReduced],
    ["OS flag", setOsReduced],
  ])("does not shake a wrong answer with the %s, and answering still works", async (_n, enable) => {
    enable();
    const screen = await renderQuiz();
    await answer(screen, WRONG);

    expectNoFeedbackAnimation();
    expect(fillOf(screen, WRONG)).toBe(
      getAnswerColors(lightTheme.colors, "selectedWrong").background,
    );
    await next(screen);
    expect(screen.getByText("Question 2 of 4")).toBeTruthy();
  });

  it.each([
    ["in-app flag", setInAppReduced],
    ["OS flag", setOsReduced],
  ])("does not pulse a correct answer with the %s", async (_n, enable) => {
    enable();
    const screen = await renderQuiz();
    await answer(screen, RIGHT);

    expectNoFeedbackAnimation();
    expect(fillOf(screen, RIGHT)).toBe(
      getAnswerColors(lightTheme.colors, "selectedCorrect").background,
    );
  });
});

describe("QuizScreen answer accessibility", () => {
  it("names every option by its visible text and keeps a 48dp target", async () => {
    const screen = await renderQuiz();
    practiceQuestions[0].options.forEach((text, index) => {
      const option = screen.getByTestId(`quiz-answer-option-${index}`);
      expect(option.props.accessibilityLabel).toContain(text);
      expect(within(option).getByText(text)).toBeTruthy();
      expect(StyleSheet.flatten(option.props.style).minHeight).toBeGreaterThanOrEqual(48);
    });
  });
});

describe("QuizScreen combo after a miss", () => {
  it("shows x2 once two right answers follow a miss", async () => {
    const screen = await renderQuiz({
      practiceQuestions: [...practiceQuestions, ...practiceQuestions],
    });
    await answerAndNext(screen, RIGHT);
    await answerAndNext(screen, RIGHT);
    await answerAndNext(screen, WRONG);
    await answerAndNext(screen, RIGHT);
    await answer(screen, RIGHT);
    expect(screen.getByText("×2 combo")).toBeTruthy();
  });
});
