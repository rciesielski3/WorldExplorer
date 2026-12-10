import React from "react";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QuizStatsScreen } from "../QuizStatsScreen";
import { QuizHistoryProvider } from "../../context/QuizHistoryContext";
import { ThemeProvider } from "../../context/ThemeContext";
import { useReducedMotion } from "react-native-reanimated";
import { StyleSheet } from "react-native";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside QuizStatsScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import "../../i18n";

const QUIZ_SESSIONS_STORAGE_KEY = "worldexplorer_quiz_sessions";

const renderQuizStatsScreen = () =>
  render(
    <NavigationContainer>
      <ThemeProvider>
        <QuizHistoryProvider>
          <QuizStatsScreen navigation={{ navigate: jest.fn() } as any} />
        </QuizHistoryProvider>
      </ThemeProvider>
    </NavigationContainer>,
  );

const reduced = useReducedMotion as jest.Mock;

describe("QuizStatsScreen", () => {
  beforeEach(async () => {
    // Existing assertions read final values; the counting animation has its own tests below.
    reduced.mockReturnValue(true);
    await AsyncStorage.clear();
  });
  afterEach(() => {
    reduced.mockReturnValue(false);
  });

  it("renders without crashing and shows the stats header", async () => {
    const { getByText } = renderQuizStatsScreen();

    // ThemeProvider and QuizHistoryProvider both read persisted state from
    // AsyncStorage on mount; flush those promises before asserting.
    await act(async () => {});

    expect(getByText("Quiz Statistics")).toBeTruthy();
  });

  it("displays total quizzes, current streak, and best score from history", async () => {
    const now = Date.now();
    await AsyncStorage.setItem(
      QUIZ_SESSIONS_STORAGE_KEY,
      JSON.stringify([
        { id: "1", timestamp: now, difficulty: "easy", score: 6, timeTaken: 30 },
        { id: "2", timestamp: now, difficulty: "medium", score: 9, timeTaken: 45 },
      ]),
    );

    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});

    expect(within(getByTestId("stat-total-quizzes")).getByText("2")).toBeTruthy();
    expect(within(getByTestId("stat-best-score")).getByText("90%")).toBeTruthy();
  });

  it("shows the streak card with milestone progress when there is a streak", async () => {
    await AsyncStorage.setItem(
      QUIZ_SESSIONS_STORAGE_KEY,
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 6, timeTaken: 30 },
      ]),
    );
    const { getByTestId, getByText } = renderQuizStatsScreen();
    await act(async () => {});

    expect(getByTestId("stats-streak-card")).toBeTruthy();
    expect(getByText("Next milestone: 7 days (6 to go)")).toBeTruthy();
  });

  it("hides the streak card without a streak", async () => {
    const { queryByTestId } = renderQuizStatsScreen();
    await act(async () => {});

    expect(queryByTestId("stats-streak-card")).toBeNull();
  });

  it("renders all 4 achievement badges from ACHIEVEMENTS", async () => {
    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});

    expect(getByTestId("achievement-first_quiz")).toBeTruthy();
    expect(getByTestId("achievement-on_fire")).toBeTruthy();
    expect(getByTestId("achievement-country_master")).toBeTruthy();
    expect(getByTestId("achievement-improver")).toBeTruthy();
  });

  it("clears quiz history when the clear history button is pressed", async () => {
    await AsyncStorage.setItem(
      QUIZ_SESSIONS_STORAGE_KEY,
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 50, timeTaken: 20 },
      ]),
    );

    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});

    expect(within(getByTestId("stat-total-quizzes")).getByText("1")).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByTestId("clear-history-btn"));
    });

    const stored = await AsyncStorage.getItem(QUIZ_SESSIONS_STORAGE_KEY);
    expect(stored).toBeNull();
  });

  describe("stat numbers", () => {
    const seed = () =>
      AsyncStorage.setItem(
        QUIZ_SESSIONS_STORAGE_KEY,
        JSON.stringify([
          { id: "1", timestamp: Date.now(), difficulty: "easy", score: 6, timeTaken: 30 },
          { id: "2", timestamp: Date.now(), difficulty: "medium", score: 9, timeTaken: 45 },
        ]),
      );

    it("exposes the final value to assistive tech from the first frame and counts up visually", async () => {
      reduced.mockReturnValue(false);
      jest.useFakeTimers();
      try {
        await seed();
        const { getByTestId } = renderQuizStatsScreen();
        await act(async () => {});

        const total = within(getByTestId("stat-total-quizzes"));
        expect(total.getByLabelText("2")).toBeTruthy();
        expect(total.getByText("0")).toBeTruthy();
        expect(within(getByTestId("stat-best-score")).getByLabelText("90%")).toBeTruthy();

        act(() => {
          jest.advanceTimersByTime(2000);
        });
        expect(total.getByText("2")).toBeTruthy();
        expect(within(getByTestId("stat-current-streak")).getByText("1")).toBeTruthy();
        expect(within(getByTestId("stat-best-score")).getByText("90%")).toBeTruthy();
      } finally {
        jest.useRealTimers();
      }
    });

    it("shows the final values at once under reduced motion", async () => {
      await seed();
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(within(getByTestId("stat-total-quizzes")).getByText("2")).toBeTruthy();
      expect(within(getByTestId("stat-best-score")).getByText("90%")).toBeTruthy();
    });
  });

  it("draws the screen background", async () => {
    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});
    expect(getByTestId("screen-background", { includeHiddenElements: true })).toBeTruthy();
  });

  it.each([["not json"], ['{"a":1}'], ["7"], ['[null, 3, {"score":"x"}]']])(
    "shows zeroed stats for a corrupt stored value %s and keeps it",
    async (raw) => {
      await AsyncStorage.setItem(QUIZ_SESSIONS_STORAGE_KEY, raw);
      const { getByTestId, queryByTestId } = renderQuizStatsScreen();
      await act(async () => {});

      expect(within(getByTestId("stat-total-quizzes")).getByText("0")).toBeTruthy();
      expect(within(getByTestId("stat-best-score")).getByText("0%")).toBeTruthy();
      expect(queryByTestId("stats-streak-card")).toBeNull();
      expect(await AsyncStorage.getItem(QUIZ_SESSIONS_STORAGE_KEY)).toBe(raw);
    },
  );

  it("lets the stat cards and badges wrap instead of using fixed widths", async () => {
    const { getByTestId, getAllByText } = renderQuizStatsScreen();
    await act(async () => {});
    for (const id of ["stat-total-quizzes", "stat-best-score", "achievement-first_quiz"]) {
      const style = StyleSheet.flatten(getByTestId(id).props.style);
      expect(typeof style.width).not.toBe("string");
      expect(style.flexBasis).toBeDefined();
    }
    // No achievement label is truncated.
    for (const label of getAllByText(/./)) {
      expect(label.props.numberOfLines).toBeUndefined();
    }
  });

  it("does not leak an unhandled rejection when clearing history fails", async () => {
    const spy = jest.spyOn(AsyncStorage, "removeItem").mockRejectedValue(new Error("disk"));
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    try {
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      await act(async () => {
        fireEvent.press(getByTestId("clear-history-btn"));
      });
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
      spy.mockRestore();
    }
  });

  it.each([
    ["total 0", 0],
    ["total as a string", "x"],
    ["total NaN-like null", null],
  ])("drops sessions with an invalid %s", async (_name, total) => {
    await AsyncStorage.setItem(
      QUIZ_SESSIONS_STORAGE_KEY,
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 5, total, timeTaken: 1 },
      ]),
    );
    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});
    expect(within(getByTestId("stat-total-quizzes")).getByText("0")).toBeTruthy();
    expect(within(getByTestId("stat-best-score")).getByText("0%")).toBeTruthy();
  });

  it("keeps a session with a valid total", async () => {
    await AsyncStorage.setItem(
      QUIZ_SESSIONS_STORAGE_KEY,
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 5, total: 5, timeTaken: 1 },
      ]),
    );
    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});
    expect(within(getByTestId("stat-best-score")).getByText("100%")).toBeTruthy();
  });
});
