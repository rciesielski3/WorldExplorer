import React from "react";
import { StyleSheet } from "react-native";
import type { TextStyle, ViewStyle } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import ExploreScreen from "../ExploreScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { commonTokens } from "../../theme/tokens";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
// Side effect: initializes the shared i18next instance, matching App.tsx.
import "../../i18n";

jest.mock("../../src/components/AdBanner", () => "AdBanner");

const CHIP_LABELS = ["All", "Europe", "Asia", "Americas", "Africa", "Oceania"];

// Jest has no layout engine, so these tests lock in the style contract that
// keeps Yoga from squashing the chips rather than measuring pixels.
const renderExploreScreen = async () => {
  const utils = render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <ExploreScreen
            navigation={{ navigate: jest.fn() } as never}
            route={{ key: "Explore", name: "Explore" } as never}
          />
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );
  await act(async () => {});
  return utils;
};

describe("ExploreScreen region filter chips", () => {
  it("never lets the chip row grow, shrink or take a fixed height", async () => {
    const { getByTestId } = await renderExploreScreen();
    const style: ViewStyle = StyleSheet.flatten(getByTestId("region-filter-row").props.style);

    // A horizontal ScrollView defaults to flexShrink: 1 and clips its content
    expect(style.flexShrink).toBe(0);
    expect(style.flexGrow).toBe(0);
    expect(style.height).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
  });

  it.each(CHIP_LABELS)("gives the %s chip a 48dp target that can grow with text", async (label) => {
    const { getByLabelText } = await renderExploreScreen();
    const chip = getByLabelText(label);
    const style: ViewStyle & TextStyle = StyleSheet.flatten(chip.props.style);

    expect(style.minHeight).toBeGreaterThanOrEqual(commonTokens.touchTarget.minimum);
    expect(style.height).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
    expect(style.paddingVertical).toBeGreaterThan(0);
  });

  it("scrolls the header and chips with the list so short screens can reach them", async () => {
    const { getByTestId } = await renderExploreScreen();
    const list = getByTestId("explore-list");

    expect(list.findByProps({ testID: "region-filter-row" })).toBeTruthy();
    expect(list.findByProps({ testID: "search-input" })).toBeTruthy();
  });

  it("keeps the search text and selected chip when no country matches", async () => {
    const { getByTestId, getByLabelText, getByText } = await renderExploreScreen();

    fireEvent.press(getByLabelText("Asia"));
    fireEvent.changeText(getByTestId("search-input"), "zzzznonexistentzzzz");

    expect(getByTestId("search-input").props.value).toBe("zzzznonexistentzzzz");
    expect(getByLabelText("Asia").props.accessibilityState).toEqual({ selected: true });
    expect(getByText(/no countries/i)).toBeTruthy();
  });
});
