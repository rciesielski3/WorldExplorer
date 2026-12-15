import React from "react";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QuizStatsScreen } from "../QuizStatsScreen";
import { QuizHistoryProvider } from "../../context/QuizHistoryContext";
import { ThemeProvider } from "../../context/ThemeContext";
import { useReducedMotion } from "react-native-reanimated";
import { StyleSheet } from "react-native";
import { logger } from "../../utils/logger";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside QuizStatsScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import "../../i18n";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";

const QUIZ_SESSIONS_STORAGE_KEY = "worldexplorer_quiz_sessions";

const renderQuizStatsScreen = () =>
  render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <QuizHistoryProvider>
            <QuizStatsScreen navigation={{ navigate: jest.fn() } as any} />
          </QuizHistoryProvider>
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );

const reduced = useReducedMotion as jest.Mock;

/** Opens the confirm dialog and confirms it. */
const clearHistoryConfirmed = async (getByTestId: ReturnType<typeof render>["getByTestId"]) => {
  await act(async () => {
    fireEvent.press(getByTestId("clear-history-btn"));
  });
  await act(async () => {
    fireEvent.press(getByTestId("confirm-dialog-confirm"));
  });
};

describe("QuizStatsScreen back button", () => {
  it.each([
    [true, 1, 0],
    [false, 0, 1],
  ])("goes back, or Home without history (canGoBack %s)", async (canGoBack, backs, homes) => {
    const navigation = {
      goBack: jest.fn(),
      navigate: jest.fn(),
      canGoBack: jest.fn(() => canGoBack),
    };
    const { getByLabelText } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <QuizHistoryProvider>
              <QuizStatsScreen navigation={navigation} />
            </QuizHistoryProvider>
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );
    await act(async () => {});

    fireEvent.press(getByLabelText("Go back"));
    expect(navigation.goBack).toHaveBeenCalledTimes(backs);
    expect(navigation.navigate).toHaveBeenCalledTimes(homes);
  });
});

describe("QuizStatsScreen", () => {
  beforeEach(async () => {
    // Existing assertions read final values; the counting animation has its own tests below.
    reduced.mockReturnValue(true);
    await AsyncStorage.clear();
  });
  afterEach(() => {
    reduced.mockReturnValue(false);
  });

  it("renders without crashing, with Back and no screen title", async () => {
    const { getByText, queryByText } = renderQuizStatsScreen();

    // ThemeProvider and QuizHistoryProvider both read persisted state from
    // AsyncStorage on mount; flush those promises before asserting.
    await act(async () => {});

    expect(getByText("Back")).toBeTruthy();
    expect(queryByText("Quiz Statistics")).toBeNull();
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

    await clearHistoryConfirmed(getByTestId);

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
    // A Once override, not spyOn + mockRestore: removeItem is already a jest.fn, and restoring
    // it would drop the store-backed implementation for the tests that run afterwards.
    (AsyncStorage.removeItem as jest.Mock).mockClear();
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    const { getByTestId } = renderQuizStatsScreen();
    await act(async () => {});
    await clearHistoryConfirmed(getByTestId);
    // Jest itself fails the test on an unhandled rejection; wait a tick so it would surface.
    await act(async () => {
      await new Promise((resolve) => setImmediate(resolve));
    });
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(QUIZ_SESSIONS_STORAGE_KEY);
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
  describe("edge cases", () => {
    const dismissNotice = async (getByText: ReturnType<typeof render>["getByText"]) => {
      await act(async () => {
        fireEvent.press(getByText("OK"));
      });
    };

    let sessionSeq = 0;
    const session = (extra: Record<string, unknown> = {}) => ({
      id: `session-${++sessionSeq}`,
      timestamp: Date.now(),
      difficulty: "easy",
      score: 5,
      timeTaken: 1,
      ...extra,
    });
    const seed = (sessions: unknown[]) =>
      AsyncStorage.setItem(QUIZ_SESSIONS_STORAGE_KEY, JSON.stringify(sessions));

    it("shows zeros and no streak card for an empty history", async () => {
      await seed([]);
      const { getByTestId, queryByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(within(getByTestId("stat-total-quizzes")).getByText("0")).toBeTruthy();
      expect(within(getByTestId("stat-current-streak")).getByText("0")).toBeTruthy();
      expect(within(getByTestId("stat-best-score")).getByText("0%")).toBeTruthy();
      expect(queryByTestId("stats-streak-card")).toBeNull();
    });

    it("shows large totals in full", async () => {
      await seed(Array.from({ length: 1234 }, (_v, i) => session({ id: `s${i}` })));
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(within(getByTestId("stat-total-quizzes")).getByText("1234")).toBeTruthy();
      expect(getByTestId("stat-total-quizzes").props.accessibilityLabel).toBe(
        "Total Quizzes: 1234",
      );
    });

    it("rounds the best score to a whole percent of the session length", async () => {
      await seed([session({ score: 1, total: 3 }), session({ score: 2, total: 3 })]);
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(within(getByTestId("stat-best-score")).getByText("67%")).toBeTruthy();
    });

    it("ignores corrupt entries but keeps the valid ones in the stats", async () => {
      await seed([
        session({ score: 8 }),
        null,
        "x",
        session({ score: "9" }),
        session({ total: 0 }),
      ]);
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(within(getByTestId("stat-total-quizzes")).getByText("1")).toBeTruthy();
      expect(within(getByTestId("stat-best-score")).getByText("80%")).toBeTruthy();
    });

    it("every stat card label contains its visible text", async () => {
      await seed([session({ score: 10 })]);
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      for (const [id, visible] of [
        ["stat-total-quizzes", "Total Quizzes"],
        ["stat-current-streak", "Current Streak"],
        ["stat-best-score", "Best Score"],
      ] as const) {
        const card = getByTestId(id);
        expect(card.props.accessible).toBe(true);
        expect(card.props.accessibilityLabel).toContain(visible);
        expect(within(card).getByText(visible)).toBeTruthy();
      }
    });

    it("clear button is a 48dp button whose label is its visible text", async () => {
      const { getByTestId, getByText } = renderQuizStatsScreen();
      await act(async () => {});
      const button = getByTestId("clear-history-btn");
      expect(button.props.accessibilityRole).toBe("button");
      expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(48);
      expect(button.props.accessibilityLabel).toBe(getByText("Clear Quiz History").props.children);
    });

    it("clearing resets every number to zero and hides the streak card", async () => {
      await seed([session({ score: 9 })]);
      const { getByTestId, queryByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(getByTestId("stats-streak-card")).toBeTruthy();
      await clearHistoryConfirmed(getByTestId);
      expect(within(getByTestId("stat-total-quizzes")).getByText("0")).toBeTruthy();
      expect(within(getByTestId("stat-best-score")).getByText("0%")).toBeTruthy();
      expect(queryByTestId("stats-streak-card")).toBeNull();
    });

    it("asks for confirmation first and clears nothing on a bare press", async () => {
      (AsyncStorage.removeItem as jest.Mock).mockClear();
      await seed([session()]);
      const { getByTestId, queryByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      expect(queryByTestId("confirm-dialog-confirm")).toBeNull();
      await act(async () => {
        fireEvent.press(getByTestId("clear-history-btn"));
      });
      expect(getByTestId("confirm-dialog-confirm")).toBeTruthy();
      expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
      expect(within(getByTestId("stat-total-quizzes")).getByText("1")).toBeTruthy();
    });

    it("keeps the history when the dialog is cancelled", async () => {
      (AsyncStorage.removeItem as jest.Mock).mockClear();
      await seed([session()]);
      const { getByTestId, queryByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      await act(async () => {
        fireEvent.press(getByTestId("clear-history-btn"));
      });
      await act(async () => {
        fireEvent.press(getByTestId("confirm-dialog-cancel"));
      });
      expect(queryByTestId("confirm-dialog-confirm")).toBeNull();
      expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
      expect(within(getByTestId("stat-total-quizzes")).getByText("1")).toBeTruthy();
    });

    it("clears once when Confirm is pressed twice before the dialog closes", async () => {
      (AsyncStorage.removeItem as jest.Mock).mockClear();
      await seed([session()]);
      const { getByTestId } = renderQuizStatsScreen();
      await act(async () => {});
      await act(async () => {
        fireEvent.press(getByTestId("clear-history-btn"));
      });
      const confirm = getByTestId("confirm-dialog-confirm");
      await act(async () => {
        fireEvent.press(confirm);
        fireEvent.press(confirm);
      });
      expect(AsyncStorage.removeItem).toHaveBeenCalledTimes(1);
    });

    it("tells the user when clearing fails and keeps the history on screen", async () => {
      const logged = jest.spyOn(logger, "error").mockImplementation(() => undefined);
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
      const message = "Your quiz history could not be cleared. Please try again.";
      try {
        await seed([session()]);
        const { getByTestId, getByText, queryByText } = renderQuizStatsScreen();
        await act(async () => {});
        expect(queryByText(message)).toBeNull();
        await clearHistoryConfirmed(getByTestId);
        expect(getByText(message)).toBeTruthy();
        expect(within(getByTestId("stat-total-quizzes")).getByText("1")).toBeTruthy();
        await dismissNotice(getByText);
        expect(queryByText(message)).toBeNull();
      } finally {
        logged.mockRestore();
      }
    });

    it("shows no failure notice when clearing succeeds", async () => {
      await seed([session()]);
      const { getByTestId, queryByText } = renderQuizStatsScreen();
      await act(async () => {});
      await clearHistoryConfirmed(getByTestId);
      expect(within(getByTestId("stat-total-quizzes")).getByText("0")).toBeTruthy();
      expect(queryByText(/could not be cleared/)).toBeNull();
    });

    it("lets the user clear again after a failed clear", async () => {
      const logged = jest.spyOn(logger, "error").mockImplementation(() => undefined);
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
      try {
        await seed([session()]);
        const { getByTestId, getByText } = renderQuizStatsScreen();
        await act(async () => {});
        await clearHistoryConfirmed(getByTestId);
        expect(within(getByTestId("stat-total-quizzes")).getByText("1")).toBeTruthy();
        await dismissNotice(getByText);
        await clearHistoryConfirmed(getByTestId);
        expect(within(getByTestId("stat-total-quizzes")).getByText("0")).toBeTruthy();
      } finally {
        logged.mockRestore();
      }
    });

    it("logs a failed clear once and keeps the screen usable", async () => {
      const logged = jest.spyOn(logger, "error").mockImplementation(() => undefined);
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
      try {
        await seed([session()]);
        const { getByTestId } = renderQuizStatsScreen();
        await act(async () => {});
        await clearHistoryConfirmed(getByTestId);
        const screenLogs = logged.mock.calls.filter(([, meta]) => {
          return (meta as { context?: string } | undefined)?.context === "QuizStatsScreen";
        });
        expect(screenLogs).toHaveLength(1);
        expect(screenLogs[0][1]).toMatchObject({ metadata: { error: "disk" } });
        expect(getByTestId("clear-history-btn")).toBeTruthy();
      } finally {
        logged.mockRestore();
      }
    });
  });
});
