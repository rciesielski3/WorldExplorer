import React from "react";
import { StyleSheet, ViewStyle } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import * as quizDifficulty from "../../../utils/quizDifficulty";
import { countries } from "../../../utils/countries";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

const realGenerate = jest.requireActual<typeof quizDifficulty>(
  "../../../utils/quizDifficulty",
).generateQuestionsByDifficulty;

const renderQuizScreen = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <NavigationContainer>
        <ThemeProvider>
          <QuizScreen
            navigation={{ navigate: jest.fn() }}
            route={{ key: "Quiz", name: "Quiz", params: {} }}
          />
        </ThemeProvider>
      </NavigationContainer>
    </SafeAreaProvider>,
  );

const startQuiz = async (screen: ReturnType<typeof renderQuizScreen>) => {
  await act(async () => {});
  await act(async () => {
    fireEvent.press(screen.getByText("Easy"));
  });
};

afterEach(() => jest.restoreAllMocks());

describe("QuizScreen answer layout", () => {
  // Jest does not run Yoga, so guard the style rule instead: an answer button
  // uses `flex: 1` inside its row, which gives its label zero width when any
  // column ancestor shrink-wraps its children (build 156 showed blank answers).
  it("never shrink-wraps a column that contains the answer buttons", async () => {
    const screen = renderQuizScreen();
    await startQuiz(screen);

    let node = screen.getByTestId("quiz-answer-option-0").parent;
    const offenders: ViewStyle[] = [];
    while (node) {
      const style = (StyleSheet.flatten(node.props.style) ?? {}) as ViewStyle;
      const content = (StyleSheet.flatten(node.props.contentContainerStyle) ?? {}) as ViewStyle;
      for (const candidate of [style, content]) {
        const isRow = candidate.flexDirection === "row";
        if (!isRow && candidate.alignItems && candidate.alignItems !== "stretch") {
          offenders.push(candidate);
        }
      }
      node = node.parent;
    }

    expect(offenders).toEqual([]);
  });
});

describe("QuizScreen without questions", () => {
  it.each([
    ["the generator returns nothing", () => []],
    [
      "the generator throws",
      () => {
        throw new Error("boom");
      },
    ],
  ])("shows a localized error with retry when %s", async (_name, impl) => {
    const spy = jest
      .spyOn(quizDifficulty, "generateQuestionsByDifficulty")
      .mockImplementation(impl);
    const screen = renderQuizScreen();
    await startQuiz(screen);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Questions unavailable")).toBeTruthy();
    expect(screen.queryByText("Select Difficulty")).toBeNull();
    expect(screen.queryByTestId("question-progress")).toBeNull();

    spy.mockImplementation(realGenerate);
    await act(async () => {
      fireEvent.press(screen.getByLabelText("Try again"));
    });

    expect(screen.queryByText("Questions unavailable")).toBeNull();
    expect(screen.getByText(/Question 1 of \d+/)).toBeTruthy();
    expect(spy).toHaveBeenLastCalledWith(expect.anything(), "easy", 10);
  });
});

describe("quiz generation from the bundled dataset", () => {
  it.each(["easy", "medium", "hard"] as const)("yields 10 answerable %s questions", (level) => {
    const questions = realGenerate(countries, level, 10);

    expect(questions).toHaveLength(10);
    for (const question of questions) {
      expect(question.options).toContain(question.answer);
      expect(question.options.every((option) => option.trim().length > 0)).toBe(true);
    }
  });
});
