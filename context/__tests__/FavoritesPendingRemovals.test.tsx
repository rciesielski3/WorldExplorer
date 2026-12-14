import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNetInfo } from "@react-native-community/netinfo";
import { deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { Text, TouchableOpacity } from "react-native";
import { FavoritesProvider, useFavorites } from "../FavoritesContext";
import { logger } from "../../utils/logger";

const KEY = "worldexplorer_favorites";
const PENDING = "worldexplorer_favorites_pending_removals";

const netInfo = useNetInfo as jest.Mock;
const setOnline = (isConnected: boolean) => netInfo.mockReturnValue({ isConnected });
const getItem = AsyncStorage.getItem as jest.Mock;
const multiSet = AsyncStorage.multiSet as jest.Mock;
const realMultiSet = multiSet.getMockImplementation() as (
  pairs: Array<[string, string]>,
) => Promise<void>;
const realGetItem = getItem.getMockImplementation() as (key: string) => Promise<string | null>;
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
  /** Changes connectivity; regaining it runs a full reconcile. */
  const connect = async (isConnected: boolean) => {
    setOnline(isConnected);
    await act(async () => {
      view.rerender(tree());
    });
  };
  return { ...view, press, connect };
};

const remote = (...codes: string[]) => ({ docs: codes.map((id) => ({ id })) });
const deleted = () => (deleteDoc as jest.Mock).mock.calls.map(([code]) => code);
const added = () => (setDoc as jest.Mock).mock.calls.map(([code]) => code);

const store = async (key: string, codes: string[]) => {
  await AsyncStorage.setItem(key, JSON.stringify(codes));
};
const pendingList = async () => {
  const raw = await realGetItem(PENDING);
  return raw === null ? null : (JSON.parse(raw) as string[]).sort();
};

/** Makes the next `times` reads of one key fail. */
const failReads = (key: string, times: number) => {
  let left = times;
  getItem.mockImplementation((requested: string) =>
    requested === key && left-- > 0 ? Promise.reject(new Error("disk")) : realGetItem(requested),
  );
};

/** A promise that stays pending until released or failed. */
const deferred = <T,>() => {
  let release: (value: T) => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    release = resolve;
    fail = reject;
  });
  return { promise, release: (value: T) => release(value), fail: (error: Error) => fail(error) };
};

beforeEach(async () => {
  await AsyncStorage.clear();
  setOnline(true);
  jest.spyOn(logger, "info").mockImplementation(() => undefined);
  jest.spyOn(logger, "warn").mockImplementation(() => undefined);
  jest.spyOn(logger, "error").mockImplementation(() => undefined);
  // A document reference is its country code, so remote writes can be read back.
  (doc as jest.Mock).mockImplementation((_collection: unknown, code: string) => code);
  (getDocs as jest.Mock).mockReset().mockResolvedValue(remote("US", "FR"));
  (deleteDoc as jest.Mock).mockReset();
  (setDoc as jest.Mock).mockReset();
});
afterEach(() => {
  setOnline(true);
  getItem.mockImplementation(realGetItem);
  multiSet.mockImplementation(realMultiSet);
  (doc as jest.Mock).mockReset();
  jest.restoreAllMocks();
});

describe("remote favorites absent locally are never deleted", () => {
  it.each([
    ["a missing key", null],
    ["an empty string", ""],
    ["an empty array", "[]"],
    ["corrupt JSON", "not json"],
    ["another list", '["PL"]'],
  ])("deletes nothing for %s without pending removals", async (_name, raw) => {
    if (raw !== null) {
      await AsyncStorage.setItem(KEY, raw);
    }
    await mount();

    expect(logger.info).toHaveBeenCalledWith(
      "Favorites reconciled with Firebase",
      expect.anything(),
    );
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("deletes nothing after a fresh install adds a favorite and restarts", async () => {
    const first = await mount();
    await first.press("PL");
    first.unmount();
    await mount();

    expect(getDocs).toHaveBeenCalledTimes(2);
    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe("pending removals", () => {
  it("replays an offline removal after a restart, then forgets it", async () => {
    await store(KEY, ["US", "PL"]);
    setOnline(false);
    const first = await mount();
    await first.press("US");
    expect(await pendingList()).toEqual(["US"]);
    first.unmount();

    setOnline(true);
    await mount();

    expect(deleted()).toEqual(["US"]);
    expect(await pendingList()).toEqual([]);
  });

  it("drops a code that is added again", async () => {
    await store(KEY, ["US"]);
    setOnline(false);
    const first = await mount();
    await first.press("US");
    await first.press("US");
    expect(await pendingList()).toEqual([]);
    first.unmount();

    setOnline(true);
    await mount();
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("does not delete a pending code that is a current favorite", async () => {
    await store(KEY, ["US"]);
    await store(PENDING, ["US"]);
    await mount();

    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("forgets a code once the toggle has deleted it remotely", async () => {
    await store(KEY, ["US"]);
    const { press } = await mount();
    await press("US");

    expect(deleted()).toEqual(["US"]);
    expect(await pendingList()).toEqual([]);
  });

  it("keeps a code whose remote delete failed in the toggle", async () => {
    await store(KEY, ["US"]);
    (deleteDoc as jest.Mock).mockRejectedValue(new Error("offline"));
    const { press } = await mount();
    await press("US");

    expect(await pendingList()).toEqual(["US"]);
  });

  it("keeps a code whose remote delete failed in reconcile", async () => {
    await store(PENDING, ["US"]);
    (deleteDoc as jest.Mock).mockRejectedValue(new Error("offline"));
    await mount();

    expect(deleted()).toEqual(["US"]);
    expect(await pendingList()).toEqual(["US"]);
  });

  it("honors a re-add made while Firestore is answering", async () => {
    await store(PENDING, ["US"]);
    const answer = deferred<unknown>();
    (getDocs as jest.Mock).mockImplementationOnce(() => answer.promise);
    const { press } = await mount();
    await press("US");
    await act(async () => {
      answer.release(remote("US", "FR"));
    });

    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("does not write back a favorite removed while Firestore is answering", async () => {
    await store(KEY, ["US"]);
    const answer = deferred<unknown>();
    (getDocs as jest.Mock).mockImplementationOnce(() => answer.promise);
    const { press } = await mount();
    await press("US");
    await act(async () => {
      answer.release(remote());
    });

    expect(setDoc).not.toHaveBeenCalled();
  });
});

describe("a pending list that cannot be used", () => {
  it("is empty when corrupt and replaced by the next removal", async () => {
    await store(KEY, ["PL"]);
    await AsyncStorage.setItem(PENDING, "not json");
    setOnline(false);
    const { press } = await mount();
    await press("PL");

    expect(await pendingList()).toEqual(["PL"]);
  });

  it("deletes nothing and is not overwritten while it cannot be read", async () => {
    await store(KEY, ["PL"]);
    await store(PENDING, ["US"]);
    failReads(PENDING, 99);
    const { press } = await mount();
    expect(deleteDoc).not.toHaveBeenCalled();
    setOnline(false);
    await press("PL");

    expect(await pendingList()).toEqual(["US"]);
  });

  it("is merged with the session's removals once it can be read", async () => {
    await store(KEY, ["PL"]);
    await store(PENDING, ["FR"]);
    failReads(PENDING, 1);
    setOnline(false);
    const { press } = await mount();
    await press("PL");

    expect(await pendingList()).toEqual(["FR", "PL"]);
  });

  it("does not bring back a code added again before it could be read", async () => {
    await store(PENDING, ["FR", "US"]);
    failReads(PENDING, 1);
    setOnline(false);
    const { press } = await mount();
    await press("US");

    expect(await pendingList()).toEqual(["FR"]);
  });
});

describe("remove and add again while a delete is in flight", () => {
  it("adds after the delete, and the next reconcile restores a lost favorite", async () => {
    await store(KEY, ["US"]);
    (getDocs as jest.Mock).mockResolvedValue(remote("US"));
    const slow = deferred<void>();
    (deleteDoc as jest.Mock).mockImplementationOnce(() => slow.promise);
    const { press, connect } = await mount();
    await press("US");
    await press("US");
    expect((deleteDoc as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
      (setDoc as jest.Mock).mock.invocationCallOrder[0],
    );
    await act(async () => {
      slow.release();
    });
    expect(await pendingList()).toEqual([]);

    (setDoc as jest.Mock).mockClear();
    (getDocs as jest.Mock).mockResolvedValue(remote());
    await connect(false);
    await connect(true);
    expect(added()).toEqual(["US"]);
  });

  it("keeps a newer removal when an older toggle delete succeeds", async () => {
    await store(KEY, ["US"]);
    const slow = deferred<void>();
    (deleteDoc as jest.Mock).mockImplementationOnce(() => slow.promise);
    const { press, connect } = await mount();
    await press("US");
    await press("US");
    await connect(false);
    await press("US");
    await act(async () => {
      slow.release();
    });

    expect(await pendingList()).toEqual(["US"]);
  });

  it("keeps a newer removal when an older reconcile delete succeeds", async () => {
    await store(PENDING, ["US"]);
    const slow = deferred<void>();
    (deleteDoc as jest.Mock).mockImplementationOnce(() => slow.promise);
    const { press, connect } = await mount();
    await press("US");
    await connect(false);
    await press("US");
    await act(async () => {
      slow.release();
    });

    expect(await pendingList()).toEqual(["US"]);
  });

  it("sends no stale delete when the removal is still being saved at the re-add", async () => {
    await store(KEY, ["US"]);
    const slow = deferred<void>();
    const { press } = await mount();
    multiSet.mockImplementationOnce(async (pairs: Array<[string, string]>) => {
      await slow.promise;
      return realMultiSet(pairs);
    });
    await press("US");
    await press("US");
    await act(async () => {
      slow.release();
    });

    expect(added()).toEqual(["US"]);
    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe("retried read of the favorites", () => {
  it("does not bring back a code removed in this session", async () => {
    await store(KEY, ["US"]);
    failReads(KEY, 3);
    setOnline(false);
    const { press, getByTestId } = await mount();
    await press("US");
    await press("US");
    await press("PL");

    expect(getByTestId("list").props.children).toBe("PL");
    expect(await realGetItem(KEY)).toBe(JSON.stringify(["PL"]));
  });
});

describe("stale pending entries", () => {
  it("deletes a pending code the snapshot lacks, so it cannot delete a later favorite", async () => {
    await store(PENDING, ["US"]);
    (getDocs as jest.Mock).mockResolvedValue(remote());
    const first = await mount();
    expect(deleted()).toEqual(["US"]);
    expect(await pendingList()).toEqual([]);
    first.unmount();

    (deleteDoc as jest.Mock).mockClear();
    (getDocs as jest.Mock).mockResolvedValue(remote("US"));
    await mount();
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("drops loaded favorites from the pending list on load and saves it", async () => {
    await store(KEY, ["US"]);
    await store(PENDING, ["US", "FR"]);
    setOnline(false);
    await mount();

    expect(await pendingList()).toEqual(["FR"]);
  });

  it("does not delete a current favorite merged from a late read of the pending list", async () => {
    await store(KEY, ["US"]);
    await store(PENDING, ["US"]);
    failReads(PENDING, 1);
    setOnline(false);
    const { press, connect } = await mount();
    await press("PL");
    await connect(true);

    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe("the two keys are written together", () => {
  it("saves a removal and the favorites in one call", async () => {
    await store(KEY, ["US"]);
    setOnline(false);
    const { press } = await mount();
    multiSet.mockClear();
    await press("US");

    expect(multiSet.mock.calls).toEqual([
      [
        [
          [KEY, "[]"],
          [PENDING, '["US"]'],
        ],
      ],
    ]);
  });

  it("saves only the removal while the favorites cannot be read", async () => {
    await store(KEY, ["US"]);
    failReads(KEY, 99);
    setOnline(false);
    const { press } = await mount();
    await press("PL");
    await press("PL");

    expect(await realGetItem(KEY)).toBe('["US"]');
    expect(await pendingList()).toEqual(["PL"]);
  });

  it("saves the favorites while the removals cannot be read", async () => {
    await store(KEY, ["PL"]);
    await store(PENDING, ["US"]);
    failReads(PENDING, 99);
    setOnline(false);
    const { press } = await mount();
    await press("PL");

    expect(await realGetItem(KEY)).toBe("[]");
    expect(await pendingList()).toEqual(["US"]);
  });

  it("writes the latest favorites when a save waited for the removals to be read", async () => {
    failReads(PENDING, 1);
    setOnline(false);
    const { press } = await mount();
    const slow = deferred<string | null>();
    getItem.mockImplementationOnce(() => slow.promise);
    await press("US");
    await press("PL");
    await act(async () => {
      slow.release(null);
    });

    expect(JSON.parse((await realGetItem(KEY)) as string).sort()).toEqual(["PL", "US"]);
  });
});

describe("a save that fails", () => {
  it("keeps the change, still syncs it, and is made up by the next save", async () => {
    await store(KEY, ["US"]);
    const { press, getByTestId } = await mount();
    multiSet.mockImplementationOnce(() => Promise.reject(new Error("disk full")));
    await press("PL");

    expect(logger.error).toHaveBeenCalledWith("Failed to save favorites", expect.anything());
    expect(getByTestId("list").props.children).toBe("PL,US");
    expect(added()).toEqual(["PL"]);
    expect(await realGetItem(KEY)).toBe('["US"]');

    await press("US");
    expect(await realGetItem(KEY)).toBe('["PL"]');
  });
});

describe("deletes while the favorites cannot be read", () => {
  it("deletes nothing, keeping a pending code that may be a stored favorite", async () => {
    await store(KEY, ["US"]);
    await store(PENDING, ["US"]);
    failReads(KEY, 1);
    await mount();

    expect(logger.info).toHaveBeenCalledWith(
      "Favorites reconciled with Firebase",
      expect.anything(),
    );
    expect(deleteDoc).not.toHaveBeenCalled();
    expect(await pendingList()).toEqual(["US"]);
  });

  it("deletes pending removals again once a retried read succeeds", async () => {
    await store(PENDING, ["FR"]);
    failReads(KEY, 1);
    setOnline(false);
    const { press, connect } = await mount();
    await press("PL");
    await connect(true);

    expect(deleted()).toEqual(["FR"]);
  });
});

describe("a failed save", () => {
  it("is repaired by the next one, so a removal is not lost", async () => {
    await store(KEY, ["US"]);
    setOnline(false);
    const { press } = await mount();
    multiSet.mockRejectedValueOnce(new Error("disk"));
    await press("US");
    expect(await pendingList()).toBeNull();

    await press("PL");

    expect(await realGetItem(KEY)).toBe('["PL"]');
    expect(await pendingList()).toEqual(["US"]);
  });
});
