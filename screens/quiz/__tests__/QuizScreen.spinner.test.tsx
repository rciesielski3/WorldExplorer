import React from "react";
import { render, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import { THEMES, mapScreenColors, worstRatio } from "../../../tests/contrast";
import { withTheme } from "../../../tests/renderWithTheme";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

// The spinner is replaced as soon as the first effect runs, so record the
// colour it was rendered with instead of querying the settled tree.
const mockSpinnerColors: string[] = [];
jest.mock("react-native/Libraries/Components/ActivityIndicator/ActivityIndicator", () => ({
  __esModule: true,
  default: ({ color }: { color: string }) => {
    mockSpinnerColors.push(color);
    return null;
  },
}));

describe.each(THEMES)("QuizScreen loading spinner (%s theme)", (_name, theme) => {
  it("meets 3:1 against the screen", async () => {
    mockSpinnerColors.length = 0;
    render(
      withTheme(
        theme,
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 375, height: 812 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <NavigationContainer>
            <QuizScreen
              navigation={{ navigate: jest.fn() } as never}
              route={{ key: "Quiz", name: "Quiz", params: {} }}
            />
          </NavigationContainer>
        </SafeAreaProvider>,
      ),
    );
    await act(async () => {});

    expect(mockSpinnerColors.length).toBeGreaterThan(0);
    expect(worstRatio(mapScreenColors(theme), mockSpinnerColors[0])).toBeGreaterThanOrEqual(3);
  });
});
