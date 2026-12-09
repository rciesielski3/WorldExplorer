import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import HomeScreen from "../HomeScreen";
import { getDailyCountry } from "../../utils/dailyCountry";
import { countries } from "../../utils/countries";
import { ThemeProvider } from "../../context/ThemeContext";
import { useQuizHistory } from "../../context/QuizHistoryContext";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside HomeScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import "../../i18n";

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
});
