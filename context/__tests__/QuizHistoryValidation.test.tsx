import React from "react";
import { render, act, fireEvent } from "@testing-library/react-native";
import { Text, TouchableOpacity } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QuizHistoryProvider, useQuizHistory, toPercentage } from "../QuizHistoryContext";

const KEY = "worldexplorer_quiz_sessions";
const NOW = Date.now();
const valid = (extra: Record<string, unknown> = {}) => ({
  id: "ok",
  timestamp: NOW,
  difficulty: "easy",
  score: 5,
  timeTaken: 3,
  ...extra,
});

let api: ReturnType<typeof useQuizHistory>;
const Probe = () => {
  api = useQuizHistory();
  return (
    <>
      <Text testID="count">{api.getSessions().length}</Text>
      <Text testID="loading">{String(api.isLoading)}</Text>
      <TouchableOpacity
        testID="add"
        onPress={() =>
          void api.addQuizSession({
            timestamp: NOW,
            difficulty: "hard",
            score: 1,
            total: 2,
            timeTaken: 9,
          })
        }
      />
    </>
  );
};

const mount = async () => {
  const utils = render(
    <QuizHistoryProvider>
      <Probe />
    </QuizHistoryProvider>,
  );
  await act(async () => {});
  return utils;
};

describe("QuizHistoryProvider stored value validation", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("starts with zeroed stats and no sessions when nothing is stored", async () => {
    const { getByTestId } = await mount();
    expect(getByTestId("count").props.children).toBe(0);
    expect(getByTestId("loading").props.children).toBe("false");
    expect(api.getStats()).toEqual({
      totalQuizzes: 0,
      currentStreak: 0,
      bestScore: 0,
      lastQuizDate: 0,
    });
  });

  it.each([
    ["invalid JSON", "{nope"],
    ["an object", "{}"],
    ["a number", "7"],
    ["null", "null"],
    ["a string", '"x"'],
  ])("treats %s as an empty history, finishes loading and keeps the raw value", async (_n, raw) => {
    await AsyncStorage.setItem(KEY, raw);
    const { getByTestId } = await mount();
    expect(getByTestId("count").props.children).toBe(0);
    expect(getByTestId("loading").props.children).toBe("false");
    expect(await AsyncStorage.getItem(KEY)).toBe(raw);
  });

  it("keeps the valid sessions of a mixed array and drops every malformed one", async () => {
    const raw = JSON.stringify([
      valid({ id: "a" }),
      null,
      7,
      "x",
      valid({ id: "ts-string", timestamp: "yesterday" }),
      valid({ id: "ts-null", timestamp: null }),
      valid({ id: "score-string", score: "5" }),
      valid({ id: "score-missing", score: undefined }),
      valid({ id: "total-0", total: 0 }),
      valid({ id: "total-neg", total: -3 }),
      valid({ id: "total-null", total: null }),
      valid({ id: "total-str", total: "10" }),
      valid({ id: "b", total: 20 }),
    ]);
    await AsyncStorage.setItem(KEY, raw);
    await mount();
    expect(
      api
        .getSessions()
        .map((s) => s.id)
        .sort(),
    ).toEqual(["a", "b"]);
    expect(api.getStats().totalQuizzes).toBe(2);
    expect(await AsyncStorage.getItem(KEY)).toBe(raw);
  });

  it("finishes loading with an empty history when storage rejects", async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    const { getByTestId } = await mount();
    expect(getByTestId("count").props.children).toBe(0);
    expect(getByTestId("loading").props.children).toBe("false");
  });

  it("overwrites a corrupt stored value with only the new session once one is saved", async () => {
    await AsyncStorage.setItem(KEY, "{}");
    const { getByTestId } = await mount();
    await act(async () => {
      fireEvent.press(getByTestId("add"));
    });
    const stored = JSON.parse((await AsyncStorage.getItem(KEY)) as string);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ difficulty: "hard", score: 1, total: 2 });
  });

  it("clearHistory rejects on a storage failure and keeps both the list and the stored value", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([valid()]));
    const { getByTestId } = await mount();
    expect(getByTestId("count").props.children).toBe(1);

    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    let failure: unknown;
    await act(async () => {
      await api.clearHistory().catch((e: unknown) => {
        failure = e;
      });
    });
    expect((failure as Error).message).toBe("disk");
    expect(getByTestId("count").props.children).toBe(1);
    expect(await AsyncStorage.getItem(KEY)).not.toBeNull();
  });

  it("clearHistory empties the list and the stored value when storage succeeds", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([valid()]));
    const { getByTestId } = await mount();
    await act(async () => {
      await api.clearHistory();
    });
    expect(getByTestId("count").props.children).toBe(0);
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it("does not overwrite the stored history when the read failed and the retry fails too", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([valid({ id: "stored" })]));
    (AsyncStorage.getItem as jest.Mock)
      .mockRejectedValueOnce(new Error("disk"))
      .mockRejectedValueOnce(new Error("disk"));
    (AsyncStorage.setItem as jest.Mock).mockClear();
    const { getByTestId } = await mount();
    await act(async () => {
      fireEvent.press(getByTestId("add"));
    });
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) as string)).toHaveLength(1);
    expect(getByTestId("count").props.children).toBe(1);
  });

  it("merges the retried read into the saved history when the retry succeeds", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify([valid({ id: "stored" })]));
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    const { getByTestId } = await mount();
    await act(async () => {
      fireEvent.press(getByTestId("add"));
    });
    const stored = JSON.parse((await AsyncStorage.getItem(KEY)) as string);
    expect(stored.map((s: { id: string }) => s.id)).toContain("stored");
    expect(stored).toHaveLength(2);
    expect(getByTestId("count").props.children).toBe(2);
  });

  it("waits for the latest load under StrictMode before adding", async () => {
    const releases: Array<(value: string | null) => void> = [];
    const pending = () => new Promise<string | null>((resolve) => releases.push(resolve));
    (AsyncStorage.getItem as jest.Mock)
      .mockImplementationOnce(pending)
      .mockImplementationOnce(pending);
    const { getByTestId } = render(
      <React.StrictMode>
        <QuizHistoryProvider>
          <Probe />
        </QuizHistoryProvider>
      </React.StrictMode>,
    );
    await act(async () => {});
    expect(releases.length).toBe(2);
    await act(async () => {
      releases[0](JSON.stringify([valid({ id: "stored" })]));
    });
    await act(async () => {
      fireEvent.press(getByTestId("add"));
    });
    await act(async () => {
      releases[1](JSON.stringify([valid({ id: "stored" })]));
    });
    expect(getByTestId("count").props.children).toBe(2);
  });

  it("keeps a session added before the load finished, on top of the stored ones", async () => {
    let release: (value: string | null) => void = () => undefined;
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
      () => new Promise((resolve) => (release = resolve)),
    );
    const { getByTestId } = render(
      <QuizHistoryProvider>
        <Probe />
      </QuizHistoryProvider>,
    );
    await act(async () => {
      fireEvent.press(getByTestId("add"));
    });
    await act(async () => {
      release(JSON.stringify([valid({ id: "stored" })]));
    });
    expect(getByTestId("count").props.children).toBe(2);
    const stored = JSON.parse((await AsyncStorage.getItem(KEY)) as string);
    expect(stored).toHaveLength(2);
    expect(stored.map((s: { id: string }) => s.id)).toContain("stored");
  });
});

describe("QuizHistoryProvider clear and retry edge cases", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("clearHistory called while the load is pending waits for it, so the stored history does not come back", async () => {
    let release: (value: string | null) => void = () => undefined;
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
      () => new Promise((resolve) => (release = resolve)),
    );
    await AsyncStorage.setItem(KEY, JSON.stringify([valid({ id: "stored" })]));
    const { getByTestId } = render(
      <QuizHistoryProvider>
        <Probe />
      </QuizHistoryProvider>,
    );
    let cleared = false;
    await act(async () => {
      void api.clearHistory().then(() => {
        cleared = true;
      });
    });
    expect(cleared).toBe(false);
    await act(async () => {
      release(JSON.stringify([valid({ id: "stored" })]));
    });
    expect(cleared).toBe(true);
    expect(getByTestId("count").props.children).toBe(0);
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it("saves only the new session when the retried read finds a corrupt value", async () => {
    await AsyncStorage.setItem(KEY, "{nope");
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    const { getByTestId } = await mount();
    await act(async () => {
      fireEvent.press(getByTestId("add"));
    });
    const stored = JSON.parse((await AsyncStorage.getItem(KEY)) as string);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ difficulty: "hard", score: 1, total: 2 });
    expect(getByTestId("count").props.children).toBe(1);
  });
});

describe("toPercentage and best score with extreme values", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  const base = { id: "x", timestamp: NOW, difficulty: "easy" as const, timeTaken: 1 };

  it("handles very large counts without overflow", () => {
    expect(toPercentage({ ...base, score: 1_000_000, total: 1_000_000 })).toBe(100);
    expect(toPercentage({ ...base, score: 1, total: 3 })).toBe(33);
    expect(toPercentage({ ...base, score: 2, total: 3 })).toBe(67);
  });

  it("clamps a percentage and the best score to 100 when the score exceeds the total", async () => {
    expect(toPercentage({ ...base, score: 15, total: 10 })).toBe(100);
    expect(toPercentage({ ...base, score: 12 })).toBe(100);
    await AsyncStorage.setItem(KEY, JSON.stringify([valid({ score: 15, total: 10 })]));
    await mount();
    expect(api.getStats().bestScore).toBe(100);
  });

  it("treats a missing total as 10 and a zero score as 0%", () => {
    expect(toPercentage({ ...base, score: 7 })).toBe(70);
    expect(toPercentage({ ...base, score: 0 })).toBe(0);
  });

  it("best score is the highest percentage across a large history", async () => {
    await AsyncStorage.clear();
    const many = Array.from({ length: 500 }, (_v, i) =>
      valid({ id: `s${i}`, score: i % 10, timestamp: NOW - i * 1000 }),
    );
    many.push(valid({ id: "top", score: 99, total: 100 }));
    await AsyncStorage.setItem(KEY, JSON.stringify(many));
    await mount();
    expect(api.getStats().totalQuizzes).toBe(501);
    expect(api.getStats().bestScore).toBe(99);
  });
});
