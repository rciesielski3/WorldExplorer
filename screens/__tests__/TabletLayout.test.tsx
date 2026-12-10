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
  <NavigationContainer>
    <ThemeProvider>
      <FavoritesProvider>
        <QuizHistoryProvider>{ui}</QuizHistoryProvider>
      </FavoritesProvider>
    </ThemeProvider>
  </NavigationContainer>
);

const screens: [string, React.ReactElement][] = [
  [
    "FavoritesScreen",
    <FavoritesScreen key="f" navigation={{ navigate: jest.fn() } as any} route={{} as any} />,
  ],
  ["QuizStatsScreen", <QuizStatsScreen key="q" navigation={{ navigate: jest.fn() } as any} />],
  [
    "ComparisonScreen",
    <ComparisonScreen
      key="c"
      route={{ params: {} } as any}
      navigation={{ setOptions: jest.fn() } as any}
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
