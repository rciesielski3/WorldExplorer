import React from "react";
import { render } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import { THEMES } from "../../../tests/contrast";
import { withTheme } from "../../../tests/renderWithTheme";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

// The loading branch only exists until the first effect runs, so record what
// the first frame rendered instead of querying the settled tree.
const mockSkeletonHeights: number[] = [];
jest.mock("../../../src/components/ui/Skeleton", () => ({
  Skeleton: ({ height }: { height: number }) => {
    mockSkeletonHeights.push(height);
    return null;
  },
}));
const mockSpinners: unknown[] = [];
jest.mock("react-native/Libraries/Components/ActivityIndicator/ActivityIndicator", () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockSpinners.push(props);
    return null;
  },
}));

describe.each(THEMES)("QuizScreen loading state (%s theme)", (_name, theme) => {
  it("renders a skeleton layout (question card + 4 options), not a spinner", () => {
    mockSkeletonHeights.length = 0;
    mockSpinners.length = 0;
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
    expect(mockSkeletonHeights).toHaveLength(5);
    expect(mockSpinners).toHaveLength(0);
  });
});
