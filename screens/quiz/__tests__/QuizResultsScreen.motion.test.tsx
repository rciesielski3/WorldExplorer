import React from "react";
import { StyleSheet } from "react-native";
import { render, act, within } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { NavigationContext } from "@react-navigation/native";
import { QuizResultsScreen } from "../QuizResultsScreen";
import * as Preferences from "../../../context/PreferencesContext";
import { THEMES, over, parse, ratio } from "../../../tests/contrast";
import { withTheme } from "../../../tests/renderWithTheme";
import { auditContrast } from "../../../tests/auditContrast";
import { motion } from "../../../theme/tokens";
import "../../../i18n";

// A plain view that keeps the props of the animation, so a test can read them.
jest.mock("lottie-react-native", () => {
  const { View } = jest.requireActual("react-native");
  return (props: object) => <View {...props} />;
});

let mockRouteParams: object = {};
jest.mock("@react-navigation/native", () => ({
  useRoute: () => ({ params: mockRouteParams }),
  useNavigation: () => ({ replace: jest.fn() }),
  StackActions: {},
  NavigationContext: jest.requireActual("react").createContext(undefined),
}));

/** `correct` right answers out of `total`. */
const quiz = (correct: number, total: number, extra: object = {}) => ({
  score: correct,
  questions: Array.from({ length: total }, (_, i) => ({
    answer: "A",
    selectedAnswer: i < correct ? "A" : "B",
  })),
  ...extra,
});

const makeNavigation = () => {
  const handlers: Record<string, Array<() => void>> = { focus: [], blur: [] };
  return {
    navigation: {
      isFocused: () => true,
      addListener: (event: string, h: () => void) => {
        handlers[event].push(h);
        return () => undefined;
      },
    },
    emit: (event: "focus" | "blur") => act(() => handlers[event].forEach((h) => h())),
  };
};

const renderResults = async (params: object, navigation?: unknown) => {
  mockRouteParams = params;
  const screen = render(
    withTheme(
      THEMES[0][1],
      <NavigationContext.Provider value={navigation as never}>
        <QuizResultsScreen />
      </NavigationContext.Provider>,
    ),
  );
  await act(async () => {});
  return screen;
};

// The animation is decoration and hidden from screen readers, hence `hidden`.
const confetti = (screen: ReturnType<typeof render>, kind: "query" | "get") =>
  screen[`${kind}ByTestId`]("results-confetti", { includeHiddenElements: true });

let setIntervalSpy: jest.SpyInstance;
let clearIntervalSpy: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  setIntervalSpy = jest.spyOn(globalThis, "setInterval");
  clearIntervalSpy = jest.spyOn(globalThis, "clearInterval");
  (useReducedMotion as jest.Mock).mockReturnValue(false);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("QuizResultsScreen confetti", () => {
  it.each([
    ["exactly 80 %", quiz(4, 5), true],
    ["100 %", quiz(5, 5), true],
    ["just below 80 % (79 of 100)", quiz(79, 100), false],
    ["a low score", quiz(1, 5), false],
    ["a low score without the new best flag", quiz(1, 5, { isNewBest: false }), false],
    ["a low score that is a new best", quiz(1, 5, { isNewBest: true }), true],
    ["a high score that is a new best", quiz(5, 5, { isNewBest: true }), true],
    ["zero correct answers", quiz(0, 5), false],
  ])("for %s the confetti plays: %s", async (_case, params, plays) => {
    const screen = await renderResults(params);
    expect(!!confetti(screen, "query")).toBe(plays);
  });

  it("plays outside the width-capped content so it spans the whole screen", async () => {
    const screen = await renderResults(quiz(5, 5));
    const container = screen.getByTestId("content-container");
    expect(
      within(container).queryByTestId("results-confetti", { includeHiddenElements: true }),
    ).toBeNull();
    expect(confetti(screen, "get")).toBeTruthy();
  });

  it("plays once, without a loop, within the celebration budget", async () => {
    const screen = await renderResults(quiz(5, 5));
    const animation = confetti(screen, "get");
    const source = animation.props.source;
    const seconds = (source.op - source.ip) / source.fr / animation.props.speed;
    expect(animation.props.loop).toBe(false);
    expect(animation.props.autoPlay).toBe(true);
    expect(seconds * 1000).toBeLessThanOrEqual(1200);
    expect(motion.duration.celebrate).toBeLessThanOrEqual(1200);
  });

  it("is removed once it has finished", async () => {
    const screen = await renderResults(quiz(5, 5));
    act(() => confetti(screen, "get").props.onAnimationFinish());
    expect(confetti(screen, "query")).toBeNull();
  });

  it("is dropped when the screen loses focus and does not come back on return", async () => {
    const { navigation, emit } = makeNavigation();
    const screen = await renderResults(quiz(5, 5), navigation);
    expect(confetti(screen, "query")).not.toBeNull();

    emit("blur");
    expect(confetti(screen, "query")).toBeNull();
    emit("focus");
    expect(confetti(screen, "query")).toBeNull();
  });

  it("is never drawn under reduced motion, whatever the score", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderResults(quiz(5, 5, { isNewBest: true }));
    expect(confetti(screen, "query")).toBeNull();
  });
});

describe("QuizResultsScreen score counter", () => {
  it("counts up and ends at the exact rounded percentage", async () => {
    const screen = await renderResults(quiz(2, 3));
    const badge = within(screen.getByTestId("score-badge"));
    expect(badge.getByText("0%")).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(motion.duration.celebrate / 2);
    });
    const midway = Number.parseInt(String(badge.getByText(/%$/).props.children), 10);
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(67);

    await act(async () => {
      jest.advanceTimersByTime(motion.duration.celebrate);
    });
    expect(badge.getByText("67%")).toBeTruthy();
  });

  it("announces the final result before the count has finished", async () => {
    const screen = await renderResults(quiz(2, 3));
    const ring = screen.getByRole("progressbar");
    expect(ring.props.accessibilityLabel).toBe("Score 67 percent, 2 of 3 correct");
    expect(ring.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 67 });
  });

  it("shows the final percentage at once under reduced motion, with no timer running", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderResults(quiz(2, 3));
    expect(within(screen.getByTestId("score-badge")).getByText("67%")).toBeTruthy();
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  it("clears its interval when it unmounts mid-count", async () => {
    const screen = await renderResults(quiz(2, 3));
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    const timer = setIntervalSpy.mock.results[0].value;
    expect(clearIntervalSpy).not.toHaveBeenCalledWith(timer);
    screen.unmount();
    expect(clearIntervalSpy).toHaveBeenCalledWith(timer);
  });

  it("keeps the number inside the fixed badge at large font sizes", async () => {
    const screen = await renderResults(quiz(5, 5));
    const badge = screen.getByTestId("score-badge");
    // The circle has a fixed size, so its texts must not scale past it.
    expect(within(badge).getByText("0%").props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.2);
    expect(within(badge).getByText("Correct").props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.2);
    expect(screen.UNSAFE_queryAllByProps({ numberOfLines: 1 })).toHaveLength(0);
  });
});

describe("QuizResultsScreen new best", () => {
  it("says so, only when it is one", async () => {
    expect(
      (await renderResults(quiz(1, 5, { isNewBest: true }))).getByText("New best!"),
    ).toBeTruthy();
    expect((await renderResults(quiz(5, 5))).queryByText("New best!")).toBeNull();
  });

  it("still says so under reduced motion", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    expect(
      (await renderResults(quiz(1, 5, { isNewBest: true }))).getByText("New best!"),
    ).toBeTruthy();
  });
});

describe.each(THEMES)("QuizResultsScreen ring and new best (%s theme)", (_name, theme) => {
  it("draws the ring arc at 3:1 on the background and the track under it", () => {
    const background = parse(theme.colors.background);
    const track = over(parse(theme.colors.surfaceVariant), background);
    expect(ratio(parse(theme.colors.successFill), background)).toBeGreaterThanOrEqual(3);
    expect(ratio(parse(theme.colors.successFill), track)).toBeGreaterThanOrEqual(3);
  });

  it("has no text or icon below AA with the new best badge shown", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    mockRouteParams = quiz(1, 5, { isNewBest: true });
    const screen = render(withTheme(theme, <QuizResultsScreen />));
    await act(async () => {});
    const { failures, checked } = auditContrast(screen.toJSON(), [parse(theme.colors.background)]);
    expect(checked).toBeGreaterThan(10);
    expect(failures).toEqual([]);
    const badge = StyleSheet.flatten(screen.getByTestId("new-best").props.style);
    expect(badge.backgroundColor).toBe(theme.colors.warningStrong);
  });
});

describe("QuizResultsScreen odd scores", () => {
  it.each([
    [1, 3, "33%"],
    [2, 3, "67%"],
    [1, 6, "17%"],
    [2, 7, "29%"],
  ])("ends at the exact rounded percentage for %i of %i", async (correct, total, text) => {
    const screen = await renderResults(quiz(correct, total));
    await act(async () => {
      jest.advanceTimersByTime(motion.duration.celebrate * 2);
    });
    expect(within(screen.getByTestId("score-badge")).getByText(text)).toBeTruthy();
    expect(screen.getByRole("progressbar").props.accessibilityValue.now).toBe(
      Number.parseInt(text, 10),
    );
  });
});

describe("QuizResultsScreen in-app reduced motion", () => {
  it("draws no confetti and no counter timer when the in-app flag is on", async () => {
    jest.spyOn(Preferences, "usePreferences").mockReturnValue({
      reduceMotion: true,
      hapticsEnabled: true,
      setReduceMotion: jest.fn().mockResolvedValue(undefined),
      setHapticsEnabled: jest.fn().mockResolvedValue(undefined),
      isLoaded: true,
    });
    const screen = await renderResults(quiz(5, 5, { isNewBest: true }));
    expect(confetti(screen, "query")).toBeNull();
    expect(setIntervalSpy).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("score-badge")).getByText("100%")).toBeTruthy();
  });
});

describe("QuizResultsScreen buttons", () => {
  it.each(["Play Again", "Share Score"])(
    "%s has its visible text as name and a 48dp target",
    async (name) => {
      const screen = await renderResults(quiz(3, 5));
      const button = screen.getByRole("button", { name });
      expect(within(button).getByText(name)).toBeTruthy();
      // Walk up from the label to the first box that has a height.
      let node = within(button).getByText(name).parent;
      let height = 0;
      while (node && !height) {
        const style = StyleSheet.flatten(node.props.style) as
          { height?: number; minHeight?: number } | undefined;
        height = Math.max(style?.height ?? 0, style?.minHeight ?? 0);
        node = node.parent;
      }
      expect(height).toBeGreaterThanOrEqual(48);
    },
  );
});

describe("QuizResultsScreen without questions", () => {
  it("shows 0 % instead of NaN when the question list is empty", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderResults({ score: 0, questions: [] });
    expect(JSON.stringify(screen.toJSON())).not.toContain("NaN");
    expect(within(screen.getByTestId("score-badge")).getByText("0%")).toBeTruthy();
  });
});
