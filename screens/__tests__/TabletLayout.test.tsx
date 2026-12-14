import React from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import type { ViewStyle } from "react-native";
import { render, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FavoritesScreen } from "../FavoritesScreen";
import { QuizStatsScreen } from "../QuizStatsScreen";
import { ComparisonScreen } from "../ComparisonScreen";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { QuizHistoryProvider } from "../../context/QuizHistoryContext";
import { ThemeProvider } from "../../context/ThemeContext";
import { commonTokens } from "../../theme/tokens";
import "../../i18n";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const max = commonTokens.layout.maxContentWidth;
const setWidth = (width: number) =>
  (useWindowDimensions as jest.Mock).mockReturnValue({
    width,
    height: 1000,
    scale: 2,
    fontScale: 1,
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

const nav = { navigate: jest.fn(), setOptions: jest.fn() } as never;

const screens: [string, React.ReactElement][] = [
  [
    "FavoritesScreen",
    <FavoritesScreen key="f" navigation={{ navigate: jest.fn() } as never} route={{} as never} />,
  ],
  ["QuizStatsScreen", <QuizStatsScreen key="q" navigation={{ navigate: jest.fn() } as never} />],
  [
    "ComparisonScreen",
    <ComparisonScreen
      key="c"
      route={{ params: {} } as never}
      navigation={{ setOptions: jest.fn() } as never}
    />,
  ],
];

describe.each(screens)("%s on wide screens", (_name, element) => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("caps content to layout.maxContentWidth on a tablet", async () => {
    setWidth(max + 300);
    const { getByTestId } = render(wrap(element));
    await act(async () => {});

    const style = StyleSheet.flatten(getByTestId("content-container").props.style as ViewStyle);
    expect(style.maxWidth).toBe(max);
  });

  it("does not constrain content on a phone", async () => {
    setWidth(360);
    const { getByTestId } = render(wrap(element));
    await act(async () => {});

    const style = StyleSheet.flatten(getByTestId("content-container").props.style as ViewStyle);
    expect(style.maxWidth).toBeUndefined();
  });
});

describe("other states on wide screens", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  const capped = (
    getByTestId: (id: string) => ReturnType<ReturnType<typeof render>["getByTestId"]>,
  ) => StyleSheet.flatten(getByTestId("content-container").props.style as ViewStyle).maxWidth;

  it.each([
    [
      "favorites skeleton",
      <FavoritesScreen key="f" navigation={nav} route={{} as never} />,
      "favorites-skeleton",
    ],
    ["stats skeleton", <QuizStatsScreen key="q" navigation={nav} />, "stats-skeleton"],
  ])("caps the %s while loading", async (_name, element, loadingId) => {
    setWidth(max + 300);
    // Without the data providers the contexts keep their default isLoading: true.
    const { getByTestId } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>{element}</ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );
    await act(async () => {});
    expect(getByTestId(loadingId)).toBeTruthy();
    expect(capped(getByTestId)).toBe(max);
  });

  it("caps the favorites list once countries are saved", async () => {
    await AsyncStorage.setItem("worldexplorer_favorites", JSON.stringify(["CH"]));
    setWidth(max + 300);
    const { getByTestId, queryByTestId } = render(
      wrap(<FavoritesScreen navigation={nav} route={{} as never} />),
    );
    await act(async () => {});
    expect(queryByTestId("favorites-skeleton")).toBeNull();
    expect(getByTestId("favorite-card-CH")).toBeTruthy();
    expect(capped(getByTestId)).toBe(max);
  });

  it("caps the stats once a quiz was played", async () => {
    await AsyncStorage.setItem(
      "worldexplorer_quiz_sessions",
      JSON.stringify([
        { id: "1", timestamp: Date.now(), difficulty: "easy", score: 3, total: 5, timeTaken: 30 },
      ]),
    );
    setWidth(max + 300);
    const { getByTestId, queryByTestId } = render(wrap(<QuizStatsScreen navigation={nav} />));
    await act(async () => {});
    expect(queryByTestId("stats-skeleton")).toBeNull();
    expect(getByTestId("stat-total-quizzes")).toBeTruthy();
    expect(capped(getByTestId)).toBe(max);
  });
});
