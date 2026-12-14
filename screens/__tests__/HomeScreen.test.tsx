import React from "react";
import { I18nManager, StyleSheet } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import HomeScreen from "../HomeScreen";
import { getDailyCountry } from "../../utils/dailyCountry";
import * as countriesModule from "../../utils/countries";
import { countries } from "../../utils/countries";
import { logger } from "../../utils/logger";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useReducedMotion } from "react-native-reanimated";
import { commonTokens, lightTheme, motion } from "../../theme/tokens";
import { parse, ratio } from "../../tests/contrast";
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

  it.each([
    ["en", "Where to today?"],
    ["pl", "Dokąd dziś?"],
  ])("headlines with a question under the greeting (%s)", async (lng, headline) => {
    await i18n.changeLanguage(lng);
    try {
      const { getByText, queryByText } = renderHomeScreen();
      await act(async () => {});

      expect(getByText(headline)).toBeTruthy();
      expect(queryByText(/World Explorer/)).toBeNull();
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("shows the country-of-the-day hero with a time-of-day greeting", async () => {
    const { getByTestId, getByText } = renderHomeScreen();
    await act(async () => {});

    expect(getByTestId("hero-daily-country")).toBeTruthy();
    expect(getByText(/Good (night|morning|afternoon|evening)/)).toBeTruthy();
  });

  // Centring would move the hero when the streak and challenge load after it, and its
  // entering animation keeps the old position on device, so the cards would overlap.
  it("top-aligns the content so late-loading cards cannot move what is above them", async () => {
    const { getByTestId } = renderHomeScreen();
    await act(async () => {});

    const style = StyleSheet.flatten(getByTestId("home-scroll").props.contentContainerStyle);
    expect(style.justifyContent ?? "flex-start").toBe("flex-start");
    // Exactly the height of the floating gear, so the greeting starts below it.
    expect(style.paddingTop).toBe(commonTokens.touchTarget.minimum);
  });

  describe("HomeScreen - streak and daily country", () => {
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

    it("opens the country of the day as the daily challenge, so its quiz is about it", async () => {
      const { getByTestId } = renderHomeScreen();
      await act(async () => {});

      fireEvent.press(getByTestId("hero-daily-country-cta"));

      expect(mockNavigate).toHaveBeenCalledWith("CountryDetails", {
        country: expect.objectContaining({ code: expect.any(String) }),
        fromDailyChallenge: true,
      });
    });
  });

  describe("continents", () => {
    const REGIONS = ["Europe", "Asia", "Americas", "Africa", "Oceania"];

    it("offers five 48dp continent tiles instead of the challenge card", async () => {
      const { getByTestId, queryByTestId, queryByText } = renderHomeScreen();
      await act(async () => {});

      for (const region of REGIONS) {
        const tile = getByTestId(`continent-${region}`);
        expect(tile.props.accessibilityRole).toBe("button");
        expect(tile.props.accessibilityLabel).toBe(region);
        const style = StyleSheet.flatten(tile.props.style);
        expect(style.minHeight).toBeGreaterThanOrEqual(48);
      }
      expect(queryByTestId("daily-challenge-card")).toBeNull();
      expect(queryByText("Today's Challenge")).toBeNull();
    });

    it.each(REGIONS)("opens Explore with %s preselected", async (region) => {
      const { getByTestId } = renderHomeScreen();
      await act(async () => {});

      fireEvent.press(getByTestId(`continent-${region}`));

      expect(mockNavigate).toHaveBeenCalledWith("Explore", { region });
    });

    it("returns to an Explore already in the stack instead of pushing a second one", async () => {
      const popTo = jest.fn();
      const getState = () => ({ routes: [{ name: "Explore" }, { name: "Home" }] });
      const { getByTestId } = render(
        <WithSafeArea>
          <ThemeProvider>
            <HomeScreen
              navigation={{ navigate: mockNavigate, popTo, getState } as any}
              route={{} as any}
            />
          </ThemeProvider>
        </WithSafeArea>,
      );
      await act(async () => {});

      fireEvent.press(getByTestId("continent-Asia"));

      expect(popTo).toHaveBeenCalledWith("Explore", { region: "Asia" });
      expect(mockNavigate).not.toHaveBeenCalled();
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
      expect(mockNavigate).toHaveBeenLastCalledWith("CountryDetails", {
        country: first,
        fromDailyChallenge: true,
      });

      await act(async () => {
        jest.advanceTimersByTime(4000);
      });
      fireEvent.press(getByTestId("hero-daily-country-cta"));
      expect(mockNavigate).toHaveBeenLastCalledWith("CountryDetails", {
        country: second,
        fromDailyChallenge: true,
      });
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
      fireEvent.press(getByRole("button", { name: "Open settings" }));
      expect(mockNavigate).toHaveBeenCalledWith("Settings");

      await act(async () => {
        resolve(countries);
      });
      expect(queryByTestId("skeleton", { includeHiddenElements: true })).toBeNull();
      expect(getByTestId("hero-daily-country")).toBeTruthy();
    });

    it("shows the unavailable message, logs the error and keeps the screen usable when the fetch fails", async () => {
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
      fireEvent.press(getByRole("button", { name: "Open settings" }));
      expect(mockNavigate).toHaveBeenCalledWith("Settings");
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

  describe("hero navigation", () => {
    afterEach(() => jest.useRealTimers());

    it("pressing the hero opens CountryDetails of exactly the country of the day, once", async () => {
      const day = new Date(Date.UTC(2026, 11, 9, 12, 0, 0));
      jest.useFakeTimers().setSystemTime(day);
      const expected = getDailyCountry(countries, day);
      const { getByTestId, getByText } = renderHomeScreen();
      await act(async () => {});

      fireEvent.press(getByTestId("hero-daily-country-cta"));

      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith("CountryDetails", {
        country: expected,
        fromDailyChallenge: true,
      });
      expect(getByText(expected!.translations.en.name, { exact: false })).toBeTruthy();
    });
  });

  describe("local midnight while Home stays open", () => {
    afterEach(() => jest.useRealTimers());

    it("rolls over the week row", async () => {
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
      const streakLabel = () => getByTestId("streak-badge").props.accessibilityLabel;
      const week = (count: number) => i18n.t("streakWeekActive", { count });
      expect(streakLabel()).toContain(week(1));

      await act(async () => {
        jest.advanceTimersByTime(4000);
      });

      expect(streakLabel()).toContain(week(0));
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

  describe("first run", () => {
    it("shows greeting, hero and continents, with no streak, stats card or action tiles", async () => {
      const { getByTestId, getByText, queryByTestId, getAllByRole } = renderHomeScreen();
      await act(async () => {});

      expect(getByText(/Good (night|morning|afternoon|evening)/)).toBeTruthy();
      expect(getByTestId("hero-daily-country")).toBeTruthy();
      expect(getByTestId("continent-picker")).toBeTruthy();
      expect(queryByTestId("streak-badge")).toBeNull();
      expect(queryByTestId("quiz-stats-btn")).toBeNull();
      const labels = getAllByRole("button").map((b) => String(b.props.accessibilityLabel));
      expect(labels.filter((l) => /^(Explore|Map|Quiz|Favorites|Settings)\b/.test(l))).toEqual([]);
    });
  });

  describe("settings button", () => {
    afterEach(async () => {
      await i18n.changeLanguage("en");
    });

    it("is a 48dp button, pinned outside the scroll content, that opens Settings", async () => {
      const { getByTestId } = renderHomeScreen();
      await act(async () => {});

      const gear = getByTestId("home-settings-button");
      expect(gear.props.accessibilityRole).toBe("button");
      const style = StyleSheet.flatten(gear.props.style);
      expect(style.minWidth).toBeGreaterThanOrEqual(48);
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
      // A filled circle, so the gear reads as a button over the backdrop.
      expect(style.borderRadius).toBeGreaterThanOrEqual((style.minWidth as number) / 2);
      expect(style.backgroundColor).toBe(lightTheme.colors.primaryFill);
      expect(within(getByTestId("home-scroll")).queryByTestId("home-settings-button")).toBeNull();
      fireEvent.press(gear);
      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith("Settings");
    });

    it.each(["en", "de", "es", "fr", "pl"] as const)("is labelled in %s", async (lng) => {
      await i18n.changeLanguage(lng);
      const { getByTestId } = renderHomeScreen();
      await act(async () => {});
      const copy = jest.requireActual(`../../locales/${lng}.json`) as Record<string, string>;
      expect(getByTestId("home-settings-button").props.accessibilityLabel).toBe(
        copy.a11yOpenSettings,
      );
    });
  });

  describe("quiz stats card", () => {
    afterEach(() => jest.restoreAllMocks());

    it("stands out from the backdrop: solid surface, border and readable text", async () => {
      (useQuizHistory as jest.Mock).mockReturnValue({
        getStats: () => ({ ...defaultStats, totalQuizzes: 3 }),
        getSessions: () => [],
        addQuizSession: jest.fn(),
        clearHistory: jest.fn(),
        isLoading: false,
      });
      const { getByTestId, getByText } = renderHomeScreen();
      await act(async () => {});

      const card = StyleSheet.flatten(getByTestId("quiz-stats-btn").props.style);
      expect(card.backgroundColor).toBe(lightTheme.colors.surface);
      expect(card.borderWidth).toBeGreaterThanOrEqual(1);
      expect(card.borderColor).toBe(lightTheme.colors.primaryFill);
      for (const text of ["3", "Quizzes completed"]) {
        const { color } = StyleSheet.flatten(getByText(text).props.style);
        expect(
          ratio(parse(color as string), parse(card.backgroundColor as string)),
        ).toBeGreaterThan(4.5);
      }
    });

    it.each([
      [false, "chevron-right"],
      [true, "chevron-left"],
    ])("reads as tappable with a chevron (RTL %s: %s)", async (isRTL, chevron) => {
      jest.replaceProperty(I18nManager, "isRTL", isRTL);
      (useQuizHistory as jest.Mock).mockReturnValue({
        getStats: () => ({ ...defaultStats, totalQuizzes: 3 }),
        getSessions: () => [],
        addQuizSession: jest.fn(),
        clearHistory: jest.fn(),
        isLoading: false,
      });
      const { getByTestId, UNSAFE_getAllByType } = renderHomeScreen();
      await act(async () => {});

      const names = UNSAFE_getAllByType(MaterialCommunityIcons).map((icon) => icon.props.name);
      expect(names).toContain(chevron);
      fireEvent.press(getByTestId("quiz-stats-btn"));
      expect(mockNavigate).toHaveBeenCalledWith("QuizStats");
    });
  });
});
