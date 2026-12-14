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
import "../../i18n";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";

const HIDDEN = { includeHiddenElements: true };

// Providers resolve their storage in the same tick as the first effect, so the
// loading branch can only be pinned by forcing `isLoading` from the hooks.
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

describe("FavoritesScreen states", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("shows the empty card and no skeletons once loading has finished", async () => {
    const { getByTestId, queryAllByTestId } = render(
      wrap(<FavoritesScreen navigation={{ navigate: jest.fn() } as never} route={{} as never} />),
    );
    await act(async () => {});
    expect(queryAllByTestId("skeleton", HIDDEN)).toHaveLength(0);
    expect(getByTestId("empty-state-card")).toBeTruthy();
  });

  it("uses the shared empty card when a search matches nothing", async () => {
    await AsyncStorage.setItem("worldexplorer_favorites", JSON.stringify(["US"]));
    const { getByTestId, getByText } = render(
      wrap(<FavoritesScreen navigation={{ navigate: jest.fn() } as never} route={{} as never} />),
    );
    await act(async () => {});
    fireEvent.changeText(getByTestId("search-input"), "zzzzzz");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(getByTestId("empty-state-card")).toBeTruthy();
    expect(getByText("No countries match your search yet.")).toBeTruthy();
  });
});

describe("FavoritesScreen loading branch", () => {
  it("renders labelled skeletons instead of the empty card while loading", async () => {
    mockForceLoading = true;
    const { queryAllByTestId, queryByTestId, getByTestId } = render(
      wrap(<FavoritesScreen navigation={{ navigate: jest.fn() } as never} route={{} as never} />),
    );
    await act(async () => {});
    expect(queryAllByTestId("skeleton", HIDDEN).length).toBeGreaterThan(0);
    expect(queryByTestId("empty-state-card")).toBeNull();
    expect(getByTestId("favorites-skeleton").props.accessibilityLabel).toBe("Loading...");
  });
});

describe("QuizStatsScreen states", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("shows skeleton tiles (no tiles, no empty card) while history loads", async () => {
    mockForceLoading = true;
    const { queryAllByTestId, queryByTestId } = render(
      wrap(<QuizStatsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />),
    );
    await act(async () => {});
    expect(queryAllByTestId("skeleton", HIDDEN).length).toBeGreaterThan(0);
    expect(queryByTestId("stat-total-quizzes")).toBeNull();
    expect(queryByTestId("empty-state-card")).toBeNull();
  });

  it("shows the shared empty card (and no skeletons) with no history", async () => {
    const { getByTestId, queryAllByTestId, getByText } = render(
      wrap(<QuizStatsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />),
    );
    await act(async () => {});
    expect(queryAllByTestId("skeleton", HIDDEN)).toHaveLength(0);
    expect(getByTestId("empty-state-card")).toBeTruthy();
    expect(getByText("No quizzes yet")).toBeTruthy();
  });

  it("hides the empty card once there is history", async () => {
    await AsyncStorage.setItem(
      "worldexplorer_quiz_sessions",
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 6, timeTaken: 30 },
      ]),
    );
    const { queryByTestId } = render(
      wrap(<QuizStatsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />),
    );
    await act(async () => {});
    expect(queryByTestId("empty-state-card")).toBeNull();
  });
});

describe("ComparisonScreen empty state", () => {
  it("shows the shared empty card; the add button still opens the picker", async () => {
    const { getByTestId, queryByTestId } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <ComparisonScreen
              route={{ params: {} } as never}
              navigation={{ setOptions: jest.fn() } as never}
            />
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );
    await act(async () => {});
    expect(getByTestId("empty-state-card")).toBeTruthy();
    expect(queryByTestId("picker-search")).toBeNull();
    fireEvent.press(getByTestId("add-country-btn"));
    expect(getByTestId("picker-search")).toBeTruthy();
  });

  it("has no empty card once two countries are selected", async () => {
    const { queryByTestId } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <ComparisonScreen
              route={
                {
                  params: {
                    initialCountries: [
                      { code: "US", translations: { en: { name: "United States" } } },
                      { code: "FR", translations: { en: { name: "France" } } },
                    ],
                  },
                } as never
              }
              navigation={{ setOptions: jest.fn() } as never}
            />
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );
    await act(async () => {});
    expect(queryByTestId("empty-state-card")).toBeNull();
  });
});
