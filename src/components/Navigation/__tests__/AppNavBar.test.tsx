import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { AppNavBar } from "../AppNavBar";
import { ThemeProvider } from "../../../../context/ThemeContext";
import { WithSafeArea } from "../../../../tests/safeAreaTestUtils";
import { THEMES, parse, over, ratio } from "../../../../tests/contrast";
import "../../../../i18n";

const renderBar = (routeName: string | undefined, ref = makeRef()) =>
  render(
    <WithSafeArea>
      <ThemeProvider>
        <AppNavBar navigationRef={ref} routeName={routeName} />
      </ThemeProvider>
    </WithSafeArea>,
  );

function makeRef(ready = true) {
  return { navigate: jest.fn(), isReady: jest.fn(() => ready) };
}

describe("AppNavBar", () => {
  it.each(["Home", "Explore", "Map", "Quiz", "Settings"])("is visible on %s", async (name) => {
    const { queryByTestId } = renderBar(name);
    await act(async () => {});
    expect(queryByTestId("app-nav-bar")).toBeTruthy();
  });

  it.each(["CountryDetails", "QuizResults", "Comparison", "Favorites", "QuizStats", undefined])(
    "is hidden on %s",
    async (name) => {
      const { queryByTestId } = renderBar(name);
      await act(async () => {});
      expect(queryByTestId("app-nav-bar")).toBeNull();
    },
  );

  it("navigates with navigation.navigate when an item is pressed", async () => {
    const ref = makeRef();
    const { getByTestId } = renderBar("Explore", ref);
    await act(async () => {});
    fireEvent.press(getByTestId("app-nav-bar-item-Map"));
    expect(ref.navigate).toHaveBeenCalledWith("Map");
    expect(ref.navigate).toHaveBeenCalledTimes(1);
  });

  it("does not navigate before the container is ready", async () => {
    const ref = makeRef(false);
    const { getByTestId } = renderBar("Home", ref);
    await act(async () => {});
    fireEvent.press(getByTestId("app-nav-bar-item-Quiz"));
    expect(ref.navigate).not.toHaveBeenCalled();
  });

  it("marks only the current route as selected and labels every item", async () => {
    const { getByTestId, getByLabelText } = renderBar("Explore");
    await act(async () => {});
    expect(getByTestId("app-nav-bar-item-Explore").props.accessibilityState).toEqual({
      selected: true,
    });
    for (const other of ["Home", "Map", "Quiz", "Settings"]) {
      expect(getByTestId(`app-nav-bar-item-${other}`).props.accessibilityState).toEqual({
        selected: false,
      });
    }
    ["Home", "Explore", "Map", "Quiz", "Settings"].forEach((label) =>
      expect(getByLabelText(label)).toBeTruthy(),
    );
  });
});

describe.each(THEMES)("AppNavBar contrast (%s theme)", (_name, theme) => {
  const { colors } = theme;
  // The bar surface is 95% opaque over the screen; the surface itself is the worst case.
  const pill = over(parse(colors.primaryLight), parse(colors.surface));

  it("keeps the active icon at 4.5:1 over the pill", () => {
    expect(ratio(parse(colors.buttonStrong), pill)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps inactive icons at 3:1 (non-text) over the bar", () => {
    expect(ratio(parse(colors.textSecondary), parse(colors.surface))).toBeGreaterThanOrEqual(3);
  });
});
