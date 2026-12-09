import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { FavoritesProvider, useFavorites } from "../FavoritesContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Text, TouchableOpacity } from "react-native";
import { deleteDoc, getDocs } from "firebase/firestore";

const TestComponent = () => {
  const { isFavorited, toggleFavorite, getFavorites } = useFavorites();
  return (
    <>
      <Text>{isFavorited("US") ? "Favorited" : "Not Favorited"}</Text>
      <TouchableOpacity onPress={() => toggleFavorite("US")} testID="toggle-btn">
        <Text>Toggle</Text>
      </TouchableOpacity>
    </>
  );
};

describe("FavoritesContext", () => {
  beforeEach(() => {
    AsyncStorage.clear();
  });

  it("should toggle favorite", async () => {
    const { getByTestId, getByText } = render(
      <FavoritesProvider>
        <TestComponent />
      </FavoritesProvider>,
    );

    expect(getByText("Not Favorited")).toBeTruthy();

    fireEvent.press(getByTestId("toggle-btn"));

    await waitFor(() => {
      expect(getByText("Favorited")).toBeTruthy();
    });
  });

  it("should persist favorites to AsyncStorage", async () => {
    const { getByTestId } = render(
      <FavoritesProvider>
        <TestComponent />
      </FavoritesProvider>,
    );

    fireEvent.press(getByTestId("toggle-btn"));

    await waitFor(() => {
      expect(AsyncStorage.getItem("worldexplorer_favorites")).resolves.toEqual(
        JSON.stringify(["US"]),
      );
    });
  });

  it("keeps both taps of a double tap instead of reading stale state", async () => {
    const { getByTestId, getByText } = render(
      <FavoritesProvider>
        <TestComponent />
      </FavoritesProvider>,
    );

    // Two presses before React re-renders: the second must see the first.
    await act(async () => {
      fireEvent.press(getByTestId("toggle-btn"));
      fireEvent.press(getByTestId("toggle-btn"));
    });

    await waitFor(() => expect(getByText("Not Favorited")).toBeTruthy());
    expect(await AsyncStorage.getItem("worldexplorer_favorites")).toBe(JSON.stringify([]));
  });

  it("adds two different countries tapped back to back", async () => {
    const Two = () => {
      const { toggleFavorite, getFavorites } = useFavorites();
      return (
        <>
          <Text testID="list">{getFavorites().sort().join(",")}</Text>
          <TouchableOpacity
            testID="both"
            onPress={() => {
              void toggleFavorite("US");
              void toggleFavorite("PL");
            }}
          >
            <Text>both</Text>
          </TouchableOpacity>
        </>
      );
    };
    const { getByTestId } = render(
      <FavoritesProvider>
        <Two />
      </FavoritesProvider>,
    );

    await act(async () => {
      fireEvent.press(getByTestId("both"));
    });

    await waitFor(() => expect(getByTestId("list").props.children).toBe("PL,US"));
    expect(
      JSON.parse((await AsyncStorage.getItem("worldexplorer_favorites")) as string).sort(),
    ).toEqual(["PL", "US"]);
  });

  it("does not reconcile with Firebase before the stored favorites have loaded", async () => {
    let release: (value: string | null) => void = () => undefined;
    const spy = jest
      .spyOn(AsyncStorage, "getItem")
      .mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    (getDocs as jest.Mock).mockResolvedValue({ docs: [{ id: "US" }] });
    (deleteDoc as jest.Mock).mockClear();
    (getDocs as jest.Mock).mockClear();

    render(
      <FavoritesProvider>
        <TestComponent />
      </FavoritesProvider>,
    );
    await act(async () => {});
    // Connected (netinfo mock) but still loading: an empty set must not wipe the remote.
    expect(getDocs).not.toHaveBeenCalled();
    expect(deleteDoc).not.toHaveBeenCalled();

    await act(async () => {
      release(JSON.stringify(["US"]));
    });

    await waitFor(() => expect(getDocs).toHaveBeenCalledTimes(1));
    expect(deleteDoc).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
