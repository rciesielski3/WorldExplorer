import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FavoritesScreen } from "../FavoritesScreen";
import { QuizStatsScreen } from "../QuizStatsScreen";
import { ComparisonScreen } from "../ComparisonScreen";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { QuizHistoryProvider } from "../../context/QuizHistoryContext";
import { ThemeProvider } from "../../context/ThemeContext";
import i18n from "../../i18n";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";

const HIDDEN = { includeHiddenElements: true };

let mockForceLoading = false;
jest.mock("../../context/FavoritesContext", () => {
  const actual = jest.requireActual("../../context/FavoritesContext");
  return {
    ...actual,
    useFavorites: () => {
      const value = actual.useFavorites();
      return mockForceLoading ? { ...value, isLoading: true } : value;
    },
  };
});
jest.mock("../../context/QuizHistoryContext", () => {
  const actual = jest.requireActual("../../context/QuizHistoryContext");
  return {
    ...actual,
    useQuizHistory: () => {
      const value = actual.useQuizHistory();
      return mockForceLoading ? { ...value, isLoading: true } : value;
    },
  };
});

beforeEach(async () => {
  await AsyncStorage.clear();
  await i18n.changeLanguage("en");
});
afterEach(() => {
  mockForceLoading = false;
});

const wrap = (ui: React.ReactElement) => (
  <WithSafeArea>
    <NavigationContainer>
      <ThemeProvider>
        <FavoritesProvider>
          <QuizHistoryProvider>{ui}</QuizHistoryProvider>
        </FavoritesProvider>
      </ThemeProvider>
    </NavigationContainer>
  </WithSafeArea>
);

const favorites = () => (
  <FavoritesScreen navigation={{ navigate: jest.fn() } as never} route={{} as never} />
);

describe("Favorites loading transitions", () => {
  it("goes loading -> empty card without leaving skeletons behind", async () => {
    mockForceLoading = true;
    const view = render(wrap(favorites()));
    await act(async () => {});
    expect(view.getByTestId("favorites-skeleton")).toBeTruthy();
    expect(view.queryByTestId("empty-state-card")).toBeNull();
    mockForceLoading = false;
    view.rerender(wrap(favorites()));
    await act(async () => {});
    expect(view.queryByTestId("favorites-skeleton")).toBeNull();
    expect(view.queryAllByTestId("skeleton", HIDDEN)).toHaveLength(0);
    expect(view.getByTestId("empty-state-card")).toBeTruthy();
  });

  it("goes loading -> content: no cards while loading, cards after", async () => {
    await AsyncStorage.setItem("worldexplorer_favorites", JSON.stringify(["US"]));
    mockForceLoading = true;
    const view = render(wrap(favorites()));
    await act(async () => {});
    expect(view.queryByTestId("favorite-card-US")).toBeNull();
    expect(view.queryByTestId("empty-state-card")).toBeNull();
    mockForceLoading = false;
    view.rerender(wrap(favorites()));
    await act(async () => {});
    expect(view.getByTestId("favorite-card-US")).toBeTruthy();
    expect(view.queryByTestId("favorites-skeleton")).toBeNull();
    expect(view.queryByTestId("empty-state-card")).toBeNull();
  });
});

describe("QuizStats loading transitions", () => {
  const stats = () => <QuizStatsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />;

  it("goes loading -> empty: tiles and empty card replace skeletons", async () => {
    mockForceLoading = true;
    const view = render(wrap(stats()));
    await act(async () => {});
    expect(view.getByTestId("stats-skeleton")).toBeTruthy();
    expect(view.queryByTestId("stat-total-quizzes")).toBeNull();
    expect(view.queryByTestId("empty-state-card")).toBeNull();
    mockForceLoading = false;
    view.rerender(wrap(stats()));
    await act(async () => {});
    expect(view.queryByTestId("stats-skeleton")).toBeNull();
    expect(view.getByTestId("stat-total-quizzes")).toBeTruthy();
    expect(view.getByTestId("empty-state-card")).toBeTruthy();
  });

  it("hides the streak card and the empty card while loading, even with stored history", async () => {
    await AsyncStorage.setItem(
      "worldexplorer_quiz_sessions",
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 6, timeTaken: 30 },
      ]),
    );
    mockForceLoading = true;
    const view = render(wrap(stats()));
    await act(async () => {});
    expect(view.queryByTestId("stats-streak-card")).toBeNull();
    expect(view.queryByTestId("empty-state-card")).toBeNull();
    expect(view.getByTestId("stats-skeleton")).toBeTruthy();
  });

  it("shows the empty copy in the active language", async () => {
    await i18n.changeLanguage("pl");
    const view = render(wrap(stats()));
    await act(async () => {});
    expect(view.getByText(i18n.t("quizStatsEmptyTitle"))).toBeTruthy();
    expect(i18n.t("quizStatsEmptyTitle")).not.toBe("No quizzes yet");
  });
});

describe("Comparison picker empty results", () => {
  const comparison = () => (
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <ComparisonScreen
            route={{ params: {} } as never}
            navigation={{ setOptions: jest.fn() } as never}
          />
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>
  );

  it("shows a second empty card with the picker hint for a query with no match, and clears it", async () => {
    const view = render(comparison());
    await act(async () => {});
    fireEvent.press(view.getByTestId("add-country-btn"));
    // the screen's own empty card is behind the picker modal; the picker has its own
    expect(view.queryByText("Try a different name.")).toBeNull();
    fireEvent.changeText(view.getByTestId("picker-search"), "zzzzzzzz");
    await act(async () => {});
    expect(view.getByText("Try a different name.")).toBeTruthy();
    expect(view.getAllByTestId("empty-state-card").length).toBeGreaterThanOrEqual(2);
    fireEvent.changeText(view.getByTestId("picker-search"), "");
    await act(async () => {});
    expect(view.queryByText("Try a different name.")).toBeNull();
  });
});
