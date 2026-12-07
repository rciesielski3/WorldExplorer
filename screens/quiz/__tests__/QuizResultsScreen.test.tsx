import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import { THEMES, over, parse, ratio } from "../../../tests/contrast";
import { withTheme } from "../../../tests/renderWithTheme";
import { auditContrast } from "../../../tests/auditContrast";
import { lightTheme } from "../../../theme/tokens";
import { QuizResultsScreen } from "../QuizResultsScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import { QuizHistoryProvider } from "../../../context/QuizHistoryContext";
import { logger } from "../../../utils/logger";
// Side effect: initializes the shared i18next instance so `useTranslation()`
// inside QuizResultsScreen resolves real strings, matching App.tsx.
import "../../../i18n";

// lottie-react-native renders a native animation view; nothing in this repo
// mocks it yet since no test has rendered QuizResultsScreen before.
jest.mock("lottie-react-native", () => {
  const React = require("react");
  return React.forwardRef((_props: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ play: jest.fn() }));
    return null;
  });
});

// The global react-native-reanimated mock (jest.setup.js) only covers what
// other already-tested screens use (ZoomIn, useSharedValue, withSpring, a
// bare `View`). QuizResultsScreen additionally uses the default `Animated`
// export's `createAnimatedComponent`, `FadeInUp`, and `withDelay`, none of
// which the shared mock provides, so it's extended locally here.
jest.mock("react-native-reanimated", () => {
  const RN = require("react-native");
  const chainable = () => ({ delay: () => chainable(), springify: () => chainable() });
  return {
    __esModule: true,
    default: {
      createAnimatedComponent: (Component: any) => Component,
      View: RN.View,
    },
    useAnimatedStyle: jest.fn(() => ({})),
    useSharedValue: jest.fn((value: any) => ({ value })),
    withSpring: jest.fn((value: any) => value),
    withTiming: jest.fn((value: any) => value),
    withDelay: jest.fn((_delay: number, value: any) => value),
    View: RN.View,
    ZoomIn: chainable(),
    FadeInUp: chainable(),
  };
});

let mockRouteParams: any = {};
const mockReplace = jest.fn();

jest.mock("@react-navigation/native", () => ({
  useRoute: () => ({ params: mockRouteParams }),
  useNavigation: () => ({ replace: mockReplace }),
  StackActions: {},
}));

const renderQuizResultsScreen = () =>
  render(
    <ThemeProvider>
      <QuizHistoryProvider>
        <QuizResultsScreen />
      </QuizHistoryProvider>
    </ThemeProvider>,
  );

describe.each(THEMES)("QuizResultsScreen score badge (%s theme)", (_name, theme) => {
  it("draws the percentage and its label at 4.5:1 on the badge", async () => {
    mockRouteParams = { score: 1, questions: [{ answer: "A", selectedAnswer: "A" }] };
    const screen = render(
      withTheme(
        theme,
        <QuizHistoryProvider>
          <QuizResultsScreen />
        </QuizHistoryProvider>,
      ),
    );
    await act(async () => {});

    const badge = screen.getByTestId("score-badge");
    const fill = StyleSheet.flatten(badge.props.style).backgroundColor as string;
    // "Correct" is also a breakdown card label, so search inside the badge.
    [within(badge).getByText("100%"), within(badge).getByText("Correct")].forEach((node) => {
      const color = StyleSheet.flatten(node.props.style).color as string;
      expect(ratio(over(parse(color), parse(fill)), parse(fill))).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe.each(THEMES)("QuizResultsScreen contrast (%s theme)", (_name, theme) => {
  it("has no text or icon below AA", async () => {
    mockRouteParams = {
      score: 1,
      questions: [
        { answer: "A", selectedAnswer: "A" },
        { answer: "B", selectedAnswer: "C" },
      ],
    };
    const screen = render(
      withTheme(
        theme,
        <QuizHistoryProvider>
          <QuizResultsScreen />
        </QuizHistoryProvider>,
      ),
    );
    await act(async () => {});

    const { failures, checked, icons } = auditContrast(screen.toJSON(), [
      parse(theme.colors.background),
    ]);
    // Close button and the three breakdown cards.
    expect(icons).toBeGreaterThanOrEqual(4);

    expect(checked).toBeGreaterThan(10);
    expect(failures).toEqual([]);
  });
});

describe("QuizResultsScreen", () => {
  it.each([
    ["correct", lightTheme.colors.successStrong],
    ["incorrect", lightTheme.colors.errorStrong],
    ["skipped", lightTheme.colors.warningStrong],
  ])("draws the %s breakdown icon on a high-contrast fill", async (name, fill) => {
    mockRouteParams = { score: 1, questions: [{ answer: "A", selectedAnswer: "A" }] };
    const screen = renderQuizResultsScreen();
    await act(async () => {});

    const style = StyleSheet.flatten(screen.getByTestId(`result-icon-${name}`).props.style);
    expect(style.backgroundColor).toBe(fill);
  });

  let addQuizSessionSpy: jest.SpyInstance;

  beforeEach(() => {
    mockReplace.mockClear();
    addQuizSessionSpy = jest.spyOn(
      require("../../../context/QuizHistoryContext"),
      "useQuizHistory",
    );
  });

  afterEach(() => {
    addQuizSessionSpy.mockRestore();
  });

  it("auto-saves the quiz session with the difficulty and timeTaken from route params", async () => {
    mockRouteParams = {
      score: 7,
      questions: [
        { answer: "A", selectedAnswer: "A" },
        { answer: "B", selectedAnswer: "C" },
      ],
      difficulty: "hard",
      timeTaken: 42,
    };

    const addQuizSession = jest.fn().mockResolvedValue(undefined);
    addQuizSessionSpy.mockReturnValue({ addQuizSession });

    renderQuizResultsScreen();

    await act(async () => {});

    expect(addQuizSession).toHaveBeenCalledWith(
      expect.objectContaining({
        difficulty: "hard",
        score: 7,
        timeTaken: 42,
        timestamp: expect.any(Number),
      }),
    );
  });

  it("defaults to medium difficulty, 0 score, and 0 timeTaken when route params omit them", async () => {
    mockRouteParams = {
      score: 0,
      questions: [],
    };

    const addQuizSession = jest.fn().mockResolvedValue(undefined);
    addQuizSessionSpy.mockReturnValue({ addQuizSession });

    renderQuizResultsScreen();

    await act(async () => {});

    expect(addQuizSession).toHaveBeenCalledWith(
      expect.objectContaining({
        difficulty: "medium",
        score: 0,
        timeTaken: 0,
      }),
    );
  });

  it("records a country quiz in the history like any other quiz", async () => {
    mockRouteParams = {
      score: 4,
      questions: [{ answer: "A", selectedAnswer: "A" }],
      difficulty: "medium",
      timeTaken: 30,
      countryQuiz: "CH",
    };
    const addQuizSession = jest.fn().mockResolvedValue(undefined);
    addQuizSessionSpy.mockReturnValue({ addQuizSession });

    renderQuizResultsScreen();
    await act(async () => {});

    expect(addQuizSession).toHaveBeenCalledTimes(1);
    expect(addQuizSession).toHaveBeenCalledWith({
      difficulty: "medium",
      score: 4,
      timeTaken: 30,
      timestamp: expect.any(Number),
    });
  });

  it.each([
    ["repeats the country quiz", "CH", ["Quiz", { countryQuiz: "CH" }]],
    ["starts a normal quiz", undefined, ["Quiz", undefined]],
  ])("on Play Again %s", async (_case, countryQuiz, expected) => {
    mockReplace.mockClear();
    mockRouteParams = {
      score: 1,
      questions: [{ answer: "A", selectedAnswer: "A" }],
      countryQuiz,
    };
    addQuizSessionSpy.mockReturnValue({
      addQuizSession: jest.fn().mockResolvedValue(undefined),
    });
    const screen = renderQuizResultsScreen();
    await act(async () => {});

    fireEvent.press(screen.getByText("Play Again"));

    expect(mockReplace).toHaveBeenCalledWith(...expected);
  });

  it("logs an error via the shared logger when saving the quiz session fails", async () => {
    mockRouteParams = {
      score: 3,
      questions: [{ answer: "A", selectedAnswer: "A" }],
      difficulty: "easy",
      timeTaken: 10,
    };

    const failure = new Error("AsyncStorage write failed");
    const addQuizSession = jest.fn().mockRejectedValue(failure);
    addQuizSessionSpy.mockReturnValue({ addQuizSession });

    const loggerErrorSpy = jest.spyOn(logger, "error").mockImplementation(() => {});

    renderQuizResultsScreen();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(loggerErrorSpy).toHaveBeenCalledWith(
      "Failed to save quiz session",
      expect.objectContaining({
        context: "QuizResultsScreen",
        metadata: expect.objectContaining({
          error: expect.stringContaining("AsyncStorage write failed"),
        }),
      }),
    );

    loggerErrorSpy.mockRestore();
  });
});
