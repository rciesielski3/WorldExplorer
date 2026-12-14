import "react-native-gesture-handler/jestSetup";
import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { StyleSheet, Text, View } from "react-native";
import { lightTheme } from "../../theme/tokens";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FavoritesScreen } from "../FavoritesScreen";
import { FavoritesProvider, useFavorites } from "../../context/FavoritesContext";
import { ThemeProvider } from "../../context/ThemeContext";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside FavoritesScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import "../../i18n";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";

const FAVORITES_STORAGE_KEY = "worldexplorer_favorites";

const navigate = jest.fn();

const renderFavoritesScreen = () =>
  render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <FavoritesProvider>
            <FavoritesScreen navigation={{ navigate } as any} route={{} as any} />
          </FavoritesProvider>
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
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

  it("draws the search field as a filled box", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["US"]));
    const { getByTestId } = renderFavoritesScreen();
    await act(async () => {});

    const box = StyleSheet.flatten(getByTestId("search-container").props.style);
    expect(box.backgroundColor).toBe(lightTheme.colors.surface);
  });

  it.each([
    ["an accented query", "CI", "Côte"],
    ["a Polish name with ł", "IT", "Włochy"],
  ])("finds a favorite by %s", async (_case, code, query) => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([code, "US"]));
    const { getByTestId, queryByTestId } = renderFavoritesScreen();
    await act(async () => {});

    fireEvent.changeText(getByTestId("search-input"), query);

    expect(queryByTestId(`favorite-card-${code}`)).toBeTruthy();
    expect(queryByTestId("favorite-card-US")).toBeNull();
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
  it("with favorites it lists them and shows neither the empty card nor its call to action", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["FR", "US"]));
    const { getByTestId, queryByTestId, queryByLabelText } = renderFavoritesScreen();
    await act(async () => {});

    expect(getByTestId("favorite-card-FR")).toBeTruthy();
    expect(getByTestId("favorite-card-US")).toBeTruthy();
    expect(queryByTestId("empty-state-card")).toBeNull();
    expect(queryByLabelText("Explore countries")).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("keeps the string codes of a mixed stored array and ignores the rest", async () => {
    const raw = JSON.stringify(["FR", 7, null, { code: "US" }]);
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, raw);
    const { getByTestId, queryByTestId } = renderFavoritesScreen();
    await act(async () => {});

    expect(getByTestId("favorite-card-FR")).toBeTruthy();
    expect(queryByTestId("favorite-card-US")).toBeNull();
    expect(await AsyncStorage.getItem(FAVORITES_STORAGE_KEY)).toBe(raw);
  });

  it("shows the empty state without crashing when storage cannot be read", async () => {
    // The AsyncStorage mock is already a jest.fn, so a Once override needs no restore
    // (mockRestore would wipe its implementation for the following tests).
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    const { getByTestId } = renderFavoritesScreen();
    await act(async () => {});
    expect(getByTestId("empty-state-card")).toBeTruthy();
  });

  it("removing the last favorite switches to the empty state whose call to action still works", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["FR"]));
    const { getByTestId, getByLabelText, queryByTestId } = renderFavoritesScreen();
    await act(async () => {});

    await act(async () => {
      fireEvent.press(getByTestId("unfavorite-FR"));
    });
    expect(queryByTestId("favorite-card-FR")).toBeNull();
    expect(getByTestId("empty-state-card")).toBeTruthy();
    expect(await AsyncStorage.getItem(FAVORITES_STORAGE_KEY)).toBe("[]");

    fireEvent.press(getByLabelText("Explore countries"));
    expect(navigate).toHaveBeenCalledWith("Explore");
  });

  it("unfavorite control names the country in its label", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["FR"]));
    const { getByTestId } = renderFavoritesScreen();
    await act(async () => {});
    const control = getByTestId("unfavorite-FR");
    expect(control.props.accessibilityRole).toBe("button");
    expect(control.props.accessibilityLabel).toContain("France");
  });
});

describe("FavoritesScreen Explore call to action in a real stack", () => {
  const Stack = createStackNavigator();
  const Stub = () => <View />;

  beforeEach(() => AsyncStorage.clear());

  it.each([
    [
      "pops back to Explore when it is already below",
      ["Home", "Explore", "Favorites"],
      ["Home", "Explore"],
    ],
    [
      "pushes Explore when it is not in the stack",
      ["Home", "Favorites"],
      ["Home", "Favorites", "Explore"],
    ],
  ])("%s", async (_name, start, end) => {
    const ref = createNavigationContainerRef();
    const { getByText } = render(
      <WithSafeArea>
        <NavigationContainer
          ref={ref}
          initialState={{ index: start.length - 1, routes: start.map((name) => ({ name })) }}
        >
          <ThemeProvider>
            <FavoritesProvider>
              <Stack.Navigator screenOptions={{ headerShown: false, animation: "none" }}>
                <Stack.Screen name="Home" component={Stub} />
                <Stack.Screen name="Explore" component={Stub} />
                <Stack.Screen name="Favorites" component={FavoritesScreen as never} />
              </Stack.Navigator>
            </FavoritesProvider>
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );
    await act(async () => {});

    await act(async () => {
      fireEvent.press(getByText("Explore countries"));
    });

    expect(ref.getRootState()?.routes.map((route) => route.name)).toEqual(end);
  });
});

describe("FavoritesScreen search text", () => {
  beforeEach(() => AsyncStorage.clear());

  it("still shows the applied query after the list empties and fills again", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(["US"]));
    const Restore = () => {
      const { toggleFavorite } = useFavorites();
      return <Text onPress={() => toggleFavorite("US")}>restore</Text>;
    };
    const { getByTestId, getByText, queryByTestId } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <FavoritesProvider>
              <FavoritesScreen navigation={{ navigate } as never} route={{} as never} />
              <Restore />
            </FavoritesProvider>
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );
    await act(async () => {});
    fireEvent.changeText(getByTestId("search-input"), "United");

    await act(async () => {
      fireEvent.press(getByTestId("unfavorite-US"));
    });
    expect(queryByTestId("search-input")).toBeNull();

    await act(async () => {
      fireEvent.press(getByText("restore"));
    });
    expect(getByTestId("search-input").props.value).toBe("United");
  });
});
