import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ExploreScreen from "../ExploreScreen";
import { FavoritesScreen } from "../FavoritesScreen";
import QuizScreen from "../quiz/QuizScreen";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { ThemeProvider } from "../../context/ThemeContext";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import "../../i18n";

jest.mock("../../src/components/AdBanner", () => "AdBanner");

type NavMock = {
  navigate: jest.Mock;
  goBack: jest.Mock;
  canGoBack: jest.Mock;
};

const makeNav = (canGoBack: boolean): NavMock => ({
  navigate: jest.fn(),
  goBack: jest.fn(),
  canGoBack: jest.fn(() => canGoBack),
});

const wrap = (ui: React.ReactElement) =>
  render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <FavoritesProvider>{ui}</FavoritesProvider>
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );

const screens: Record<string, (nav: NavMock) => React.ReactElement> = {
  Explore: (nav) => (
    <ExploreScreen navigation={nav as never} route={{ key: "Explore", name: "Explore" } as never} />
  ),
  Quiz: (nav) => (
    <QuizScreen navigation={nav as never} route={{ key: "Quiz", name: "Quiz", params: {} }} />
  ),
  Favorites: (nav) => (
    <FavoritesScreen
      navigation={nav as never}
      route={{ key: "Favorites", name: "Favorites" } as never}
    />
  ),
};

describe.each(Object.keys(screens))("%s screen back button", (name) => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("renders a labelled, 48dp back button", async () => {
    const nav = makeNav(true);
    const { getByLabelText } = wrap(screens[name](nav));
    await act(async () => {});

    const button = getByLabelText("Go back");
    expect(button.props.accessibilityRole).toBe("button");
    const flat = Object.assign({}, ...[button.props.style].flat(5).filter(Boolean));
    expect(flat.minWidth).toBeGreaterThanOrEqual(48);
    expect(flat.minHeight).toBeGreaterThanOrEqual(48);
  });

  it("goes back when there is history", async () => {
    const nav = makeNav(true);
    const { getByLabelText } = wrap(screens[name](nav));
    await act(async () => {});

    fireEvent.press(getByLabelText("Go back"));
    expect(nav.goBack).toHaveBeenCalledTimes(1);
    expect(nav.navigate).not.toHaveBeenCalled();
  });

  it("falls back to Home when there is no history", async () => {
    const nav = makeNav(false);
    const { getByLabelText } = wrap(screens[name](nav));
    await act(async () => {});

    fireEvent.press(getByLabelText("Go back"));
    expect(nav.goBack).not.toHaveBeenCalled();
    expect(nav.navigate).toHaveBeenCalledWith("Home");
  });
});

it("Favorites shows the back button with favorites present too", async () => {
  await AsyncStorage.setItem("worldexplorer_favorites", JSON.stringify(["US"]));
  const nav = makeNav(true);
  const { getByLabelText, getByTestId } = wrap(screens.Favorites(nav));
  await act(async () => {});
  expect(getByTestId("favorite-card-US")).toBeTruthy();
  expect(getByLabelText("Go back")).toBeTruthy();
});
