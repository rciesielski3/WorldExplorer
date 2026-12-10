import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FavoritesScreen } from "../FavoritesScreen";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { ThemeProvider } from "../../context/ThemeContext";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside FavoritesScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import "../../i18n";

const FAVORITES_STORAGE_KEY = "worldexplorer_favorites";

const navigate = jest.fn();

const renderFavoritesScreen = () =>
  render(
    <NavigationContainer>
      <ThemeProvider>
        <FavoritesProvider>
          <FavoritesScreen navigation={{ navigate } as any} route={{} as any} />
        </FavoritesProvider>
      </ThemeProvider>
    </NavigationContainer>,
  );

describe("FavoritesScreen", () => {
  beforeEach(async () => {
    navigate.mockClear();
    await AsyncStorage.clear();
  });

  it("should show empty state when no favorites are stored", async () => {
    const { getByText, queryByTestId } = renderFavoritesScreen();

    // ThemeProvider and FavoritesProvider both read persisted state from
    // AsyncStorage on mount; flush those promises before asserting.
    await act(async () => {});

    expect(getByText("No favorites yet")).toBeTruthy();
    // The search bar only renders once there is at least one favorite.
    expect(queryByTestId("search-input")).toBeNull();
  });

  it("should filter favorited countries by search query", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["US", "FR"]));

    const { getByTestId, queryByTestId } = renderFavoritesScreen();

    await act(async () => {});

    expect(getByTestId("favorite-card-US")).toBeTruthy();
    expect(getByTestId("favorite-card-FR")).toBeTruthy();

    fireEvent.changeText(getByTestId("search-input"), "France");

    expect(queryByTestId("favorite-card-US")).toBeNull();
    expect(getByTestId("favorite-card-FR")).toBeTruthy();
  });

  it("draws the screen background in both the empty and the filled state", async () => {
    const empty = renderFavoritesScreen();
    await act(async () => {});
    expect(empty.getByTestId("screen-background", { includeHiddenElements: true })).toBeTruthy();
    empty.unmount();

    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["FR"]));
    const filled = renderFavoritesScreen();
    await act(async () => {});
    expect(filled.getByTestId("screen-background", { includeHiddenElements: true })).toBeTruthy();
  });

  it("empty state is an EmptyStateCard whose call to action opens Explore", async () => {
    const { getByTestId, getByLabelText } = renderFavoritesScreen();
    await act(async () => {});

    expect(getByTestId("empty-state-card")).toBeTruthy();
    fireEvent.press(getByLabelText("Explore countries"));
    await act(async () => {});
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("Explore");
  });

  it.each([["not json at all"], ['{"unexpected":"shape"}'], ["42"], ['[null, 7, {"a":1}]']])(
    "falls back to the empty state for a corrupt stored value %s and keeps it",
    async (raw) => {
      await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, raw);
      const { getByTestId } = renderFavoritesScreen();
      await act(async () => {});

      expect(getByTestId("empty-state-card")).toBeTruthy();
      expect(await AsyncStorage.getItem(FAVORITES_STORAGE_KEY)).toBe(raw);
    },
  );
});
