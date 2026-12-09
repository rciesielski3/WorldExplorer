import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import ExploreScreen from "../ExploreScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import { setHapticsEnabledFlag } from "../../utils/haptics";
import "../../i18n";

jest.mock("../../src/components/AdBanner", () => "AdBanner");

const renderExplore = async () => {
  const utils = render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <FavoritesProvider>
            <ExploreScreen
              navigation={{ navigate: jest.fn() } as never}
              route={{ key: "Explore", name: "Explore" } as never}
            />
          </FavoritesProvider>
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );
  await act(async () => {});
  return utils;
};

describe("ExploreScreen favorites (real FavoritesProvider)", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    setHapticsEnabledFlag(true);
  });

  it("toggles the heart of the pressed card only, on and off again", async () => {
    const { getByTestId } = await renderExplore();
    const state = (code: string) => getByTestId(`favorite-${code}`).props.accessibilityState;
    expect(state("AD")).toEqual({ selected: false });

    await act(async () => {
      fireEvent.press(getByTestId("favorite-AD"));
    });
    expect(state("AD")).toEqual({ selected: true });
    expect(getByTestId("favorite-AD").props.accessibilityLabel).toBe(
      "Remove Andorra from favorites",
    );
    expect(state("AF")).toEqual({ selected: false });

    await act(async () => {
      fireEvent.press(getByTestId("favorite-AD"));
    });
    expect(state("AD")).toEqual({ selected: false });
    expect(getByTestId("favorite-AD").props.accessibilityLabel).toBe("Add Andorra to favorites");
  });

  it("persists the favorite so a remounted screen shows it filled", async () => {
    const first = await renderExplore();
    await act(async () => {
      fireEvent.press(first.getByTestId("favorite-AD"));
    });
    first.unmount();

    const second = await renderExplore();
    expect(second.getByTestId("favorite-AD").props.accessibilityState).toEqual({
      selected: true,
    });
  });

  it("does not fire a haptic from the heart when haptics are disabled, but still toggles", async () => {
    setHapticsEnabledFlag(false);
    const { getByTestId } = await renderExplore();
    await act(async () => {
      fireEvent.press(getByTestId("favorite-AD"));
    });
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(getByTestId("favorite-AD").props.accessibilityState).toEqual({ selected: true });
  });
});
