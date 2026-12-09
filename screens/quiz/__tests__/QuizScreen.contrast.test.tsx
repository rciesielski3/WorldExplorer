import React from "react";
import { StyleSheet, ViewStyle } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import * as quizDifficulty from "../../../utils/quizDifficulty";
import { logger } from "../../../utils/logger";
import { THEMES, TokenTheme, mapScreenColors, worstRatio } from "../../../tests/contrast";
import { auditContrast } from "../../../tests/auditContrast";
import { withTheme } from "../../../tests/renderWithTheme";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

const practiceQuestions = [
  {
    type: "capital",
    params: { countryCode: "DE" },
    options: ["Berlin", "Rome", "Oslo"],
    answer: "Berlin",
  },
];

const renderQuiz = async (theme: TokenTheme, params: object = { practiceQuestions }) => {
  const screen = render(
    withTheme(
      theme,
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 375, height: 812 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <NavigationContainer>
          <QuizScreen
            navigation={{ navigate: jest.fn() } as never}
            route={{ key: "Quiz", name: "Quiz", params }}
          />
        </NavigationContainer>
      </SafeAreaProvider>,
    ),
  );
  await act(async () => {});
  return screen;
};

type Screen = Awaited<ReturnType<typeof renderQuiz>>;

const press = async (screen: Screen, testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
};

const finish = async (screen: Screen) => {
  await press(screen, "quiz-answer-option-0");
  await act(async () => {
    fireEvent.press(screen.getByText("Finish quiz"));
  });
};

const VIEWS: Array<[string, (theme: TokenTheme) => Promise<Screen>]> = [
  ["difficulty selector", (theme) => renderQuiz(theme, {})],
  [
    "questions unavailable",
    async (theme) => {
      jest.spyOn(quizDifficulty, "generateQuestionsByDifficulty").mockImplementation(() => []);
      jest.spyOn(logger, "warn").mockImplementation(() => undefined);
      const screen = await renderQuiz(theme, {});
      await act(async () => {
        fireEvent.press(screen.getByText("Medium"));
      });
      return screen;
    },
  ],
  ["unanswered question", (theme) => renderQuiz(theme)],
  [
    "wrong answer",
    async (theme) => {
      const screen = await renderQuiz(theme);
      await press(screen, "quiz-answer-option-1");
      return screen;
    },
  ],
  [
    "correct answer",
    async (theme) => {
      const screen = await renderQuiz(theme);
      await press(screen, "quiz-answer-option-0");
      return screen;
    },
  ],
  [
    "score",
    async (theme) => {
      const screen = await renderQuiz(theme);
      await finish(screen);
      return screen;
    },
  ],
];

afterEach(() => jest.restoreAllMocks());

const styleOf = (node: ReturnType<Screen["getByTestId"]>) =>
  StyleSheet.flatten(node.props.style) as ViewStyle;

describe.each(THEMES)("QuizScreen contrast (%s theme)", (_name, theme) => {
  const backdrops = mapScreenColors(theme);

  it.each(VIEWS)("%s view has no text or icon below AA", async (_view, open) => {
    const screen = await open(theme);
    const { failures, checked, icons } = auditContrast(screen.toJSON(), backdrops);

    expect(checked).toBeGreaterThan(5);
    // The nav bar is an app-level overlay now (AppNavBar tests cover its contrast);
    // the top bar's icon must still be audited so the walker cannot skip icons.
    expect(icons).toBeGreaterThanOrEqual(1);
    expect(failures).toEqual([]);
  });

  // Non-text parts that carry state or identify a control.
  it("outlines the selected difficulty at 3:1", async () => {
    const screen = await renderQuiz(theme, {});
    const { borderColor } = styleOf(screen.getByRole("button", { name: "Medium" }));

    expect(worstRatio(backdrops, borderColor as string)).toBeGreaterThanOrEqual(3);
  });

  it("fills the progress bar at 3:1", async () => {
    const screen = await renderQuiz(theme);
    const track = screen.getByTestId("quiz-progress");
    const fill = StyleSheet.flatten(
      (track.children[0] as ReturnType<Screen["getByTestId"]>).props.style,
    ) as ViewStyle;

    expect(worstRatio(backdrops, fill.backgroundColor as string)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ["correct", "quiz-answer-option-0"],
    ["wrong", "quiz-answer-option-1"],
  ])("edges the %s feedback panel at 3:1", async (_result, option) => {
    const screen = await renderQuiz(theme);
    await press(screen, option);
    const { borderLeftColor } = styleOf(screen.getByTestId("quiz-feedback"));

    expect(worstRatio(backdrops, borderLeftColor as string)).toBeGreaterThanOrEqual(3);
  });

  it("draws secondary lines muted, not as primary text", async () => {
    const screen = await renderQuiz(theme);
    await press(screen, "quiz-answer-option-1");

    [
      screen.getByTestId("question-progress"),
      screen.getByText("Capital"),
      screen.getByText("Oslo"),
    ].forEach((node) => {
      expect(StyleSheet.flatten(node.props.style)).toEqual(
        expect.objectContaining({ color: theme.colors.textSubtle }),
      );
    });
  });

  it("outlines an outlined button at 3:1", async () => {
    const screen = await renderQuiz(theme);
    await finish(screen);
    let node = screen.getByText("Try again").parent;
    while (node && !styleOf(node)?.borderColor) {
      node = node.parent;
    }

    expect(worstRatio(backdrops, styleOf(node!).borderColor as string)).toBeGreaterThanOrEqual(3);
  });
});
