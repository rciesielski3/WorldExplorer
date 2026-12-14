import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import { THEMES, over, parse, ratio } from "../../../tests/contrast";
import { withTheme } from "../../../tests/renderWithTheme";
import { auditContrast } from "../../../tests/auditContrast";
import { lightTheme } from "../../../theme/tokens";
import { QuizResultsScreen } from "../QuizResultsScreen";
import { useReducedMotion } from "react-native-reanimated";
import { ThemeProvider } from "../../../context/ThemeContext";
import { QuizHistoryProvider } from "../../../context/QuizHistoryContext";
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

let mockRouteParams: any = {};
const mockReplace = jest.fn();

jest.mock("@react-navigation/native", () => ({
  useRoute: () => ({ params: mockRouteParams }),
  useNavigation: () => ({ replace: mockReplace }),
  StackActions: {},
  NavigationContext: require("react").createContext(undefined),
}));

const renderQuizResultsScreen = () =>
  render(
    <ThemeProvider>
      <QuizHistoryProvider>
        <QuizResultsScreen />
      </QuizHistoryProvider>
    </ThemeProvider>,
  );

afterEach(() => (useReducedMotion as jest.Mock).mockReturnValue(false));

describe.each(THEMES)("QuizResultsScreen score badge (%s theme)", (_name, theme) => {
  it("draws the percentage and its label at 4.5:1 on the badge", async () => {
    // Reduced motion shows the final percentage at once instead of counting up.
    (useReducedMotion as jest.Mock).mockReturnValue(true);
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

    // The root paints `background` under the gradient, which would hide the other end
    // of it from the audit: walk its children over both ends instead.
    const root = screen.toJSON() as unknown as { children: Parameters<typeof auditContrast>[0] };
    const { failures, checked, icons } = auditContrast(root.children, [
      parse(theme.colors.background),
      parse(theme.backdrop.a),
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

  beforeEach(() => {
    mockReplace.mockClear();
  });

  // QuizScreen records the session; opening the results must not add another.
  it("does not record a quiz session", async () => {
    const addQuizSession = jest.fn().mockResolvedValue(undefined);
    const spy = jest
      .spyOn(require("../../../context/QuizHistoryContext"), "useQuizHistory")
      .mockReturnValue({ addQuizSession });
    mockRouteParams = { score: 1, questions: [{ answer: "A", selectedAnswer: "A" }] };

    renderQuizResultsScreen();
    await act(async () => {});

    expect(addQuizSession).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it.each([
    ["repeats the country quiz", "CH", ["Quiz", { countryQuiz: "CH" }]],
    ["starts a normal quiz", undefined, ["Quiz", undefined]],
  ])("on Play Again %s", async (_case, countryQuiz, expected) => {
    mockRouteParams = {
      score: 1,
      questions: [{ answer: "A", selectedAnswer: "A" }],
      countryQuiz,
    };
    const screen = renderQuizResultsScreen();
    await act(async () => {});

    fireEvent.press(screen.getByText("Play Again"));

    expect(mockReplace).toHaveBeenCalledWith(...expected);
  });
});

describe("QuizResultsScreen layout", () => {
  beforeEach(() => {
    mockRouteParams = { score: 1, questions: [{ answer: "A", selectedAnswer: "A" }] };
  });

  it("keeps the close button at the 48dp touch target", async () => {
    const screen = renderQuizResultsScreen();
    await act(async () => {});

    const style = StyleSheet.flatten(
      screen.getByLabelText("Close results and return to home").props.style,
    );
    expect(style.width).toBeGreaterThanOrEqual(48);
    expect(style.height).toBeGreaterThanOrEqual(48);
  });

  it("wraps the content in the width-capped container", async () => {
    const screen = renderQuizResultsScreen();
    await act(async () => {});

    expect(screen.getByTestId("content-container")).toBeTruthy();
  });
});

describe.each(THEMES)("QuizResultsScreen backdrop (%s theme)", (_name, theme) => {
  it("fades from the backdrop colour into the background behind a see-through screen", async () => {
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

    const backdrop = screen.getByTestId("results-backdrop");
    expect(backdrop.props.colors).toEqual([theme.backdrop.a, theme.colors.background]);
    expect(backdrop.props.locations).toEqual([0, 0.6]);
    // Anything opaque above the gradient would hide it.
    for (const id of ["results-safe-area", "content-container", "results-scroll"]) {
      const style = StyleSheet.flatten(screen.getByTestId(id).props.style);
      expect(style.backgroundColor).toBeUndefined();
    }
  });
});
