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

    await waitFor(async () => {
      expect(await AsyncStorage.getItem("worldexplorer_favorites")).toEqual(JSON.stringify(["US"]));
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
          <Text testID="list">{[...getFavorites()].sort().join(",")}</Text>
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
    // AsyncStorage is already a jest.fn: a Once override, not spyOn + mockRestore (which
    // would wipe the mock's implementation for every later test).
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
      () => new Promise((resolve) => (release = resolve)),
    );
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
  });
  describe("stored value validation", () => {
    const Probe = () => {
      const { getFavorites, isLoading } = useFavorites();
      return (
        <>
          <Text testID="list">{[...getFavorites()].sort().join(",")}</Text>
          <Text testID="loading">{String(isLoading)}</Text>
        </>
      );
    };
    const renderProbe = async () => {
      const utils = render(
        <FavoritesProvider>
          <Probe />
        </FavoritesProvider>,
      );
      await act(async () => {});
      return utils;
    };

    it.each([
      ["invalid JSON", "not json"],
      ["an object", "{}"],
      ["a number", "42"],
      ["a string", '"US"'],
      ["a boolean", "true"],
    ])("treats %s as no favorites, finishes loading and leaves storage alone", async (_n, raw) => {
      await AsyncStorage.setItem("worldexplorer_favorites", raw);
      const { getByTestId } = await renderProbe();
      expect(getByTestId("list").props.children).toBe("");
      expect(getByTestId("loading").props.children).toBe("false");
      expect(await AsyncStorage.getItem("worldexplorer_favorites")).toBe(raw);
    });

    it("keeps only the strings of a mixed array", async () => {
      await AsyncStorage.setItem("worldexplorer_favorites", JSON.stringify(["PL", 1, null, ["x"]]));
      const { getByTestId } = await renderProbe();
      expect(getByTestId("list").props.children).toBe("PL");
    });

    it("finishes loading with no favorites when storage rejects", async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
      const { getByTestId } = await renderProbe();
      expect(getByTestId("list").props.children).toBe("");
      expect(getByTestId("loading").props.children).toBe("false");
    });

    it("replaces a corrupt stored value with a valid array once the user toggles", async () => {
      await AsyncStorage.setItem("worldexplorer_favorites", "{}");
      const Toggle = () => {
        const { toggleFavorite } = useFavorites();
        return <TouchableOpacity testID="t" onPress={() => toggleFavorite("US")} />;
      };
      const { getByTestId } = render(
        <FavoritesProvider>
          <Toggle />
        </FavoritesProvider>,
      );
      await act(async () => {});
      await act(async () => {
        fireEvent.press(getByTestId("t"));
      });
      expect(await AsyncStorage.getItem("worldexplorer_favorites")).toBe('["US"]');
    });
  });
  describe("remote safety and load race", () => {
    const Toggle = ({ code }: { code: string }) => {
      const { toggleFavorite, getFavorites } = useFavorites();
      return (
        <>
          <Text testID="list">{[...getFavorites()].sort().join(",")}</Text>
          <TouchableOpacity testID="t" onPress={() => toggleFavorite(code)} />
        </>
      );
    };

    it.each([
      ["invalid JSON", "not json"],
      ["an object", "{}"],
    ])("does not delete remote favorites when the stored value is %s", async (_n, raw) => {
      await AsyncStorage.setItem("worldexplorer_favorites", raw);
      (getDocs as jest.Mock).mockResolvedValue({ docs: [{ id: "US" }, { id: "FR" }] });
      (deleteDoc as jest.Mock).mockClear();
      (getDocs as jest.Mock).mockClear();

      render(
        <FavoritesProvider>
          <Toggle code="PL" />
        </FavoritesProvider>,
      );
      await act(async () => {});

      await waitFor(() => expect(getDocs).toHaveBeenCalled());
      expect(deleteDoc).not.toHaveBeenCalled();
    });

    it("does not delete remote favorites when reading storage fails", async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
      (getDocs as jest.Mock).mockResolvedValue({ docs: [{ id: "US" }] });
      (deleteDoc as jest.Mock).mockClear();
      (getDocs as jest.Mock).mockClear();

      render(
        <FavoritesProvider>
          <Toggle code="PL" />
        </FavoritesProvider>,
      );
      await act(async () => {});

      await waitFor(() => expect(getDocs).toHaveBeenCalled());
      expect(deleteDoc).not.toHaveBeenCalled();
    });

    it("keeps a toggle made before the load finished, on top of the loaded favorites", async () => {
      let release: (value: string | null) => void = () => undefined;
      (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
        () => new Promise((resolve) => (release = resolve)),
      );
      const { getByTestId } = render(
        <FavoritesProvider>
          <Toggle code="PL" />
        </FavoritesProvider>,
      );
      await act(async () => {
        fireEvent.press(getByTestId("t"));
      });
      await act(async () => {
        release(JSON.stringify(["US"]));
      });

      await waitFor(() => expect(getByTestId("list").props.children).toBe("PL,US"));
      expect(
        JSON.parse((await AsyncStorage.getItem("worldexplorer_favorites")) as string).sort(),
      ).toEqual(["PL", "US"]);
    });
  });
});
