import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import HomeScreen from "../HomeScreen";
import { getDailyCountry } from "../../utils/dailyCountry";
import * as countriesModule from "../../utils/countries";
import { countries } from "../../utils/countries";
import { logger } from "../../utils/logger";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useReducedMotion } from "react-native-reanimated";
import { darkTheme, lightTheme, motion } from "../../theme/tokens";
import { over, parse, ratio } from "../../tests/contrast";
import { CELEBRATED_KEY } from "../../utils/streak";
import { ThemeProvider } from "../../context/ThemeContext";
import { useQuizHistory } from "../../context/QuizHistoryContext";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside HomeScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import i18n from "../../i18n";

// lottie-react-native renders a native animation view; HomeScreen's hero
// section plays an explore.json animation via <LottieView>, which has no
// usable implementation under Jest.
jest.mock("lottie-react-native", () => {
  const React = require("react");
  return React.forwardRef((_props: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ play: jest.fn() }));
    return null;
  });
});

// HomeScreen reads streak/quiz stats via useQuizHistory(); mocking the
// module (rather than rendering a real QuizHistoryProvider) lets each test
// control the returned stats directly, matching the plan's test spec.
jest.mock("../../context/QuizHistoryContext", () => ({
  useQuizHistory: jest.fn(),
}));

const mockNavigate = jest.fn();

const defaultStats = {
  totalQuizzes: 0,
  currentStreak: 0,
  bestScore: 0,
  lastQuizDate: 0,
};

const renderHomeScreen = () =>
  render(
    <WithSafeArea>
      <ThemeProvider>
        <HomeScreen navigation={{ navigate: mockNavigate } as any} route={{} as any} />
      </ThemeProvider>
    </WithSafeArea>,
  );

describe("HomeScreen", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    const mockUseQuizHistory = useQuizHistory as jest.Mock;
    mockUseQuizHistory.mockReturnValue({
      getStats: () => defaultStats,
      getSessions: () => [],
      addQuizSession: jest.fn(),
      clearHistory: jest.fn(),
      isLoading: false,
    });
  });

  it("renders without crashing and shows the welcome header", async () => {
    const { getAllByText } = renderHomeScreen();
    await act(async () => {});

    expect(getAllByText(/World Explorer/).length).toBeGreaterThan(0);
  });

  it("offers a Favorites action that navigates to Favorites", async () => {
    const { getByRole } = renderHomeScreen();
    await act(async () => {});

    fireEvent.press(getByRole("button", { name: /^Favorites\./ }));
    expect(mockNavigate).toHaveBeenCalledWith("Favorites");
  });

  it("shows the country-of-the-day hero with a time-of-day greeting", async () => {
    const { getByTestId, getByText } = renderHomeScreen();
    await act(async () => {});

    expect(getByTestId("hero-daily-country")).toBeTruthy();
    expect(getByText(/Good (night|morning|afternoon|evening)/)).toBeTruthy();
  });

  it.each([
    ["Explore", /^Explore\./, "Explore"],
    ["Map", /^Map\./, "Map"],
    ["Quiz", /^Quiz\./, "Quiz"],
    ["Favorites", /^Favorites\./, "Favorites"],
    ["Settings", /^Settings\./, "Settings"],
  ])("quick-action card %s navigates to %s", async (_label, name, screen) => {
    const { getByRole } = renderHomeScreen();
    await act(async () => {});

    fireEvent.press(getByRole("button", { name }));
    expect(mockNavigate).toHaveBeenCalledWith(screen);
  });

  it("vertically centres the content in the space above the nav bar", async () => {
    const { getByTestId } = renderHomeScreen();
    await act(async () => {});

    const style = StyleSheet.flatten(getByTestId("home-scroll").props.contentContainerStyle);
    expect(style).toMatchObject({ flexGrow: 1, justifyContent: "center" });
  });

  describe("HomeScreen - Streak and Daily Challenge", () => {
    it("renders StreakBadge if streak > 0", async () => {
      const mockUseQuizHistory = useQuizHistory as jest.Mock;
      mockUseQuizHistory.mockReturnValue({
        getStats: () => ({
          totalQuizzes: 10,
          currentStreak: 7,
          bestScore: 100,
          lastQuizDate: Date.now(),
        }),
        getSessions: () => [],
        addQuizSession: jest.fn(),
        clearHistory: jest.fn(),
        isLoading: false,
      });

      const { getByTestId } = renderHomeScreen();
      await act(async () => {});

      expect(getByTestId("streak-badge")).toBeTruthy();
    });

    it("shows the milestone progress and this week's activity in the streak card", async () => {
      const now = new Date();
      const mondayOffset = (now.getDay() + 6) % 7;
      (useQuizHistory as jest.Mock).mockReturnValue({
        getStats: () => ({ totalQuizzes: 3, currentStreak: 3, bestScore: 80, lastQuizDate: 0 }),
        getSessions: () => [
          { id: "a", timestamp: now.getTime(), difficulty: "easy", score: 5, timeTaken: 9 },
        ],
        addQuizSession: jest.fn(),
        clearHistory: jest.fn(),
        isLoading: false,
      });

      const { getByText, getByTestId } = renderHomeScreen();
      await act(async () => {});

      expect(getByText("3 day streak")).toBeTruthy();
      expect(getByText("Next milestone: 7 days (4 to go)")).toBeTruthy();
      const dot = getByTestId(`streak-badge-day-${mondayOffset}`);
      expect(StyleSheet.flatten(dot.props.style).backgroundColor).toBeTruthy();
    });

    it("celebrates a new milestone once: pauses the hero loops and then resumes them", async () => {
      jest.useFakeTimers();
      try {
        await AsyncStorage.clear();
        (useQuizHistory as jest.Mock).mockReturnValue({
          getStats: () => ({ totalQuizzes: 7, currentStreak: 7, bestScore: 80, lastQuizDate: 0 }),
          getSessions: () => [],
          addQuizSession: jest.fn(),
          clearHistory: jest.fn(),
          isLoading: false,
        });

        const { getByTestId, queryByTestId } = renderHomeScreen();
        await act(async () => {});
        act(() => {
          fireEvent(getByTestId("hero-daily-country"), "layout", {
            nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
          });
        });

        expect(getByTestId("streak-badge-celebration")).toBeTruthy();
        expect(queryByTestId("flight-path", { includeHiddenElements: true })).toBeNull();

        act(() => {
          jest.advanceTimersByTime(motion.duration.celebrate);
        });
        expect(queryByTestId("streak-badge-celebration")).toBeNull();
        expect(getByTestId("flight-path", { includeHiddenElements: true })).toBeTruthy();
        expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("7");
      } finally {
        jest.useRealTimers();
      }
    });

    it("does not celebrate the same milestone again after a remount", async () => {
      jest.useFakeTimers();
      try {
        await AsyncStorage.setItem(CELEBRATED_KEY, "7");
        (useQuizHistory as jest.Mock).mockReturnValue({
          getStats: () => ({ totalQuizzes: 7, currentStreak: 7, bestScore: 80, lastQuizDate: 0 }),
          getSessions: () => [],
          addQuizSession: jest.fn(),
          clearHistory: jest.fn(),
          isLoading: false,
        });
        const { getByTestId, queryByTestId } = renderHomeScreen();
        await act(async () => {});
        expect(getByTestId("streak-badge")).toBeTruthy();
        expect(queryByTestId("streak-badge-celebration")).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });

    it("does not celebrate (and keeps the hero loops) under reduced motion", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      try {
        await AsyncStorage.clear();
        (useQuizHistory as jest.Mock).mockReturnValue({
          getStats: () => ({ totalQuizzes: 7, currentStreak: 7, bestScore: 80, lastQuizDate: 0 }),
          getSessions: () => [],
          addQuizSession: jest.fn(),
          clearHistory: jest.fn(),
          isLoading: false,
        });
        const { queryByTestId, getByTestId } = renderHomeScreen();
        await act(async () => {});
        expect(getByTestId("streak-badge")).toBeTruthy();
        expect(queryByTestId("streak-badge-celebration")).toBeNull();
      } finally {
        (useReducedMotion as jest.Mock).mockReturnValue(false);
      }
    });

    it("does not render StreakBadge if streak is 0", async () => {
      const mockUseQuizHistory = useQuizHistory as jest.Mock;
      mockUseQuizHistory.mockReturnValue({
        getStats: () => ({
          totalQuizzes: 0,
          currentStreak: 0,
          bestScore: 0,
          lastQuizDate: 0,
        }),
        getSessions: () => [],
        addQuizSession: jest.fn(),
        clearHistory: jest.fn(),
        isLoading: false,
      });

      const { queryByTestId } = renderHomeScreen();
      await act(async () => {});

      expect(queryByTestId("streak-badge")).toBeNull();
    });

    it("renders DailyChallengeCard with today's country", async () => {
      const { getByTestId, getByText } = renderHomeScreen();
      await act(async () => {});

      expect(getByTestId("daily-challenge-card")).toBeTruthy();
      expect(getByText("Today's Challenge")).toBeTruthy();
    });

    it("opens the country details screen (not the quiz) when the daily challenge card is pressed", async () => {
      const { getByTestId } = renderHomeScreen();

      await act(async () => {});

      fireEvent.press(getByTestId("daily-challenge-card-button"));

      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith(
        "CountryDetails",
        expect.objectContaining({
          country: expect.objectContaining({ code: expect.any(String) }),
        }),
      );
      expect(mockNavigate).not.toHaveBeenCalledWith("Quiz", expect.anything());
      expect(mockNavigate.mock.calls[0][1].fromDailyChallenge).toBe(true);
    });

    it("does not mark the country of the day as a daily challenge", async () => {
      const { getByLabelText } = renderHomeScreen();
      await act(async () => {});

      fireEvent.press(getByLabelText(/View country/));

      expect(mockNavigate).toHaveBeenCalledWith("CountryDetails", {
        country: expect.objectContaining({ code: expect.any(String) }),
      });
    });
  });

  describe("midnight rollover", () => {
    afterEach(() => jest.useRealTimers());

    it("switches to the new day's country when UTC midnight passes", async () => {
      const before = new Date(Date.UTC(2026, 11, 9, 23, 59, 58));
      const after = new Date(Date.UTC(2026, 11, 10, 0, 0, 1));
      const first = getDailyCountry(countries, before);
      const second = getDailyCountry(countries, after);
      expect(second?.code).not.toBe(first?.code);

      jest.useFakeTimers().setSystemTime(before);
      const { getByTestId } = renderHomeScreen();
      await act(async () => {});
      fireEvent.press(getByTestId("hero-daily-country-cta"));
      expect(mockNavigate).toHaveBeenLastCalledWith("CountryDetails", { country: first });

      await act(async () => {
        jest.advanceTimersByTime(4000);
      });
      fireEvent.press(getByTestId("hero-daily-country-cta"));
      expect(mockNavigate).toHaveBeenLastCalledWith("CountryDetails", { country: second });
    });
  });

  describe("daily country loading and failure", () => {
    afterEach(() => jest.restoreAllMocks());

    it("shows a skeleton instead of the hero while the countries load, then the hero", async () => {
      let resolve!: (value: typeof countries) => void;
      jest.spyOn(countriesModule, "fetchCountries").mockReturnValue(
        new Promise<typeof countries>((r) => {
          resolve = r;
        }),
      );
      const { queryByTestId, getByTestId, getByRole } = renderHomeScreen();
      await act(async () => {});

      expect(getByTestId("skeleton", { includeHiddenElements: true })).toBeTruthy();
      expect(queryByTestId("hero-daily-country")).toBeNull();
      // The rest of the screen stays usable while loading.
      fireEvent.press(getByRole("button", { name: /^Map\./ }));
      expect(mockNavigate).toHaveBeenCalledWith("Map");

      await act(async () => {
        resolve(countries);
      });
      expect(queryByTestId("skeleton", { includeHiddenElements: true })).toBeNull();
      expect(getByTestId("hero-daily-country")).toBeTruthy();
    });

    it("shows the unavailable message, logs the error and keeps the cards usable when the fetch fails", async () => {
      jest.spyOn(countriesModule, "fetchCountries").mockRejectedValue(new Error("boom"));
      const errorSpy = jest.spyOn(logger, "error").mockImplementation(() => undefined);
      const { queryByTestId, getByText, getByRole } = renderHomeScreen();
      await act(async () => {});

      expect(getByText("Country of the day is unavailable right now.")).toBeTruthy();
      expect(queryByTestId("hero-daily-country")).toBeNull();
      expect(queryByTestId("skeleton", { includeHiddenElements: true })).toBeNull();
      expect(errorSpy).toHaveBeenCalledWith(
        "Failed to fetch countries for daily country",
        expect.objectContaining({
          context: "HomeScreen",
          metadata: expect.objectContaining({ error: "boom" }),
        }),
      );
      fireEvent.press(getByRole("button", { name: /^Quiz\./ }));
      expect(mockNavigate).toHaveBeenCalledWith("Quiz");
    });

    it("shows the unavailable message when no country is eligible", async () => {
      jest.spyOn(countriesModule, "fetchCountries").mockResolvedValue([] as never);
      const { queryByTestId, getByText } = renderHomeScreen();
      await act(async () => {});

      expect(getByText("Country of the day is unavailable right now.")).toBeTruthy();
      expect(queryByTestId("hero-daily-country")).toBeNull();
      expect(queryByTestId("skeleton", { includeHiddenElements: true })).toBeNull();
    });

    it("does not show the unavailable message when the fetch succeeds", async () => {
      const { queryByText } = renderHomeScreen();
      await act(async () => {});
      expect(queryByText("Country of the day is unavailable right now.")).toBeNull();
    });
  });

  describe("hero and cards navigation", () => {
    afterEach(() => jest.useRealTimers());

    it("pressing the hero opens CountryDetails of exactly the country of the day, once", async () => {
      const day = new Date(Date.UTC(2026, 11, 9, 12, 0, 0));
      jest.useFakeTimers().setSystemTime(day);
      const expected = getDailyCountry(countries, day);
      const { getByTestId, getByText } = renderHomeScreen();
      await act(async () => {});

      fireEvent.press(getByTestId("hero-daily-country-cta"));

      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith("CountryDetails", { country: expected });
      expect(getByText(expected!.translations.en.name, { exact: false })).toBeTruthy();
    });

    it("each quick-action card navigates once, without opening a country", async () => {
      const { getByRole } = renderHomeScreen();
      await act(async () => {});

      for (const [name, screen] of [
        [/^Explore\./, "Explore"],
        [/^Map\./, "Map"],
        [/^Quiz\./, "Quiz"],
        [/^Favorites\./, "Favorites"],
        [/^Settings\./, "Settings"],
      ] as const) {
        mockNavigate.mockClear();
        fireEvent.press(getByRole("button", { name }));
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(screen);
      }
    });

    it("renders exactly the five quick-action cards", async () => {
      const { getAllByRole } = renderHomeScreen();
      await act(async () => {});
      const cards = getAllByRole("button").filter((b) =>
        /^(Explore|Map|Quiz|Favorites|Settings)\./.test(String(b.props.accessibilityLabel)),
      );
      expect(cards).toHaveLength(5);
    });
  });

  describe("accented action cards", () => {
    afterEach(async () => {
      await AsyncStorage.removeItem("app_theme_preference");
    });

    const cards = ["explore", "map", "quiz", "favorites", "settings"] as const;
    const cases = (["light", "dark"] as const).flatMap((mode) =>
      cards.map((key) => [key, mode] as const),
    );

    it.each(cases)(
      "draws the %s card with its own accent and readable text (%s)",
      async (key, mode) => {
        await AsyncStorage.setItem("app_theme_preference", mode);
        const theme = mode === "dark" ? darkTheme : lightTheme;
        const { getByTestId } = renderHomeScreen();
        await act(async () => {});
        const styleOf = (id: string) => StyleSheet.flatten(getByTestId(id).props.style);
        const accent = theme.accents[key];

        expect(styleOf(`home-action-${key}`).borderColor).toBe(accent.border);
        expect(styleOf(`home-action-tint-${key}`).backgroundColor).toBe(accent.tint);
        expect(styleOf(`home-action-icon-${key}`).backgroundColor).toBe(accent.solid);

        const card = over(
          parse(accent.tint),
          over(parse(theme.colors.card), parse(theme.colors.background)),
        );
        const subtitle = `home${key[0].toUpperCase()}${key.slice(1)}Subtitle`;
        for (const copy of [i18n.t(key), i18n.t(subtitle)]) {
          const text = within(getByTestId(`home-action-tint-${key}`)).getByText(copy);
          const color = parse(StyleSheet.flatten(text.props.style).color as string);
          expect(ratio(over(color, card), card)).toBeGreaterThanOrEqual(4.5);
        }
      },
    );
  });

  describe("local midnight while Home stays open", () => {
    afterEach(() => jest.useRealTimers());

    it("rolls over the week row and picks a new daily challenge", async () => {
      await AsyncStorage.clear();
      // Sunday, the last day of the Monday-first week.
      const sunday = new Date(2026, 11, 13, 12, 0, 0).getTime();
      const getSessions = () => [
        { id: "a", timestamp: sunday, difficulty: "easy" as const, score: 1, timeTaken: 1 },
      ];
      (useQuizHistory as jest.Mock).mockReturnValue({
        getStats: () => ({ ...defaultStats, currentStreak: 2 }),
        getSessions,
        addQuizSession: jest.fn(),
        clearHistory: jest.fn(),
        isLoading: false,
      });
      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 13, 23, 59, 58));
      const { getByTestId } = renderHomeScreen();
      await act(async () => {});
      const storedDate = async () =>
        JSON.parse((await AsyncStorage.getItem("worldexplorer_daily_challenge"))!).dateKey;
      expect(await storedDate()).toBe("2026-12-13");
      const streakLabel = () => getByTestId("streak-badge").props.accessibilityLabel;
      const week = (count: number) => i18n.t("streakWeekActive", { count });
      expect(streakLabel()).toContain(week(1));

      await act(async () => {
        jest.advanceTimersByTime(4000);
      });

      expect(streakLabel()).toContain(week(0));
      expect(await storedDate()).toBe("2026-12-14");
    });
  });

  describe("greeting follows the local time of day", () => {
    afterEach(() => jest.useRealTimers());

    it.each([
      [3, "Good night"],
      [5, "Good morning"],
      [13, "Good afternoon"],
      [18, "Good evening"],
    ])("at local %i:00 it says %s", async (hour, text) => {
      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 9, hour, 0, 0));
      const { getByText } = renderHomeScreen();
      await act(async () => {});
      expect(getByText(text)).toBeTruthy();
    });
  });
});
