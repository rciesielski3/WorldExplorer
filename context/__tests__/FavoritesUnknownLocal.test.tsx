import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNetInfo } from "@react-native-community/netinfo";
import { deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { Text, TouchableOpacity } from "react-native";
import { FavoritesProvider, useFavorites } from "../FavoritesContext";
import { logger } from "../../utils/logger";

const KEY = "worldexplorer_favorites";
const netInfo = useNetInfo as jest.Mock;
const setOnline = (isConnected: boolean) => netInfo.mockReturnValue({ isConnected });

const Probe = () => {
  const { toggleFavorite, getFavorites } = useFavorites();
  return (
    <>
      <Text testID="list">{[...getFavorites()].sort().join(",")}</Text>
      {["US", "PL"].map((code) => (
        <TouchableOpacity key={code} testID={code} onPress={() => toggleFavorite(code)} />
      ))}
    </>
  );
};

const tree = () => (
  <FavoritesProvider>
    <Probe />
  </FavoritesProvider>
);

const mount = async () => {
  const view = render(tree());
  await act(async () => {});
  const press = async (code: string) => {
    await act(async () => {
      fireEvent.press(view.getByTestId(code));
    });
  };
  /** Reconnects, which runs a full reconcile. */
  const goOnline = async () => {
    setOnline(true);
    await act(async () => {
      view.rerender(tree());
    });
  };
  return { ...view, press, goOnline };
};

const remote = (...codes: string[]) => ({ docs: codes.map((id) => ({ id })) });
const deleted = () => (deleteDoc as jest.Mock).mock.calls.map(([code]) => code);

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(logger, "info").mockImplementation(() => undefined);
  jest.spyOn(logger, "error").mockImplementation(() => undefined);
  // A document reference is its country code, so deletions can be read back.
  (doc as jest.Mock).mockImplementation((_collection: unknown, code: string) => code);
  (getDocs as jest.Mock).mockReset().mockResolvedValue(remote("US", "FR"));
  (deleteDoc as jest.Mock).mockReset();
  (setDoc as jest.Mock).mockReset();
});
afterEach(() => {
  setOnline(true);
  (doc as jest.Mock).mockReset();
  jest.restoreAllMocks();
});

describe("a missing or empty value is unknown, an empty array is not", () => {
  it.each([
    ["a missing key", null],
    ["an empty string", ""],
  ])("deletes nothing remotely for %s", async (_name, raw) => {
    if (raw !== null) {
      await AsyncStorage.setItem(KEY, raw);
    }
    await mount();

    expect(getDocs).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledWith(
      "Favorites reconciled with Firebase",
      expect.anything(),
    );
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("deletes the remote favorites when the stored value is []", async () => {
    await AsyncStorage.setItem(KEY, "[]");
    await mount();

    expect(deleted().sort()).toEqual(["FR", "US"]);
  });

  it.each([
    ["nothing", null],
    ["an empty string", ""],
    ["corrupt JSON", "not json"],
  ])("stays unknown when the retried read after a failure finds %s", async (_name, raw) => {
    if (raw !== null) {
      await AsyncStorage.setItem(KEY, raw);
    }
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    setOnline(false);
    const { press, goOnline } = await mount();
    await press("PL");
    await goOnline();

    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe("reconcile after writes while local is unknown", () => {
  it("deletes only the code removed in this session, never unseen remote codes", async () => {
    setOnline(false);
    const { press, goOnline } = await mount();
    await press("US");
    await press("US");
    await goOnline();

    expect(deleted()).toEqual(["US"]);
  });

  it("stays unknown after a write over a corrupt value", async () => {
    await AsyncStorage.setItem(KEY, "not json");
    setOnline(false);
    const { press, goOnline } = await mount();
    await press("PL");
    await goOnline();

    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("does not delete a code that was removed and added again", async () => {
    setOnline(false);
    const { press, goOnline } = await mount();
    await press("US");
    await press("US");
    await press("US");
    await goOnline();

    expect(setDoc).not.toHaveBeenCalled();
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("counts a removal made while Firestore is answering", async () => {
    let answer: (value: unknown) => void = () => undefined;
    (getDocs as jest.Mock).mockImplementationOnce(() => new Promise((r) => (answer = r)));
    setOnline(false);
    const { press, goOnline } = await mount();
    await press("US");
    await goOnline();
    await press("US");
    // The toggle itself is online and deletes once; reconcile must see the removal too.
    (deleteDoc as jest.Mock).mockClear();
    await act(async () => {
      answer(remote("US", "FR"));
    });

    expect(deleted()).toEqual(["US"]);
  });

  it("honors a re-add made while Firestore is answering", async () => {
    let answer: (value: unknown) => void = () => undefined;
    (getDocs as jest.Mock).mockImplementationOnce(() => new Promise((r) => (answer = r)));
    setOnline(false);
    const { press, goOnline } = await mount();
    await press("US");
    await press("US");
    await goOnline();
    await press("US");
    await act(async () => {
      answer(remote("US", "FR"));
    });

    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("does not bring back a removed code when a retried read succeeds later", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify(["US"]));
    (AsyncStorage.getItem as jest.Mock)
      .mockRejectedValueOnce(new Error("disk"))
      .mockRejectedValueOnce(new Error("disk"))
      .mockRejectedValueOnce(new Error("disk"));
    setOnline(false);
    const { press, getByTestId } = await mount();
    await press("US");
    await press("US");
    await press("PL");

    expect(getByTestId("list").props.children).toBe("PL");
    expect(await AsyncStorage.getItem(KEY)).toBe(JSON.stringify(["PL"]));
  });
});
