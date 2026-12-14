import React from "react";
import { renderHook, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QuizHistoryProvider, useQuizHistory, type QuizSession } from "../QuizHistoryContext";
import { logger } from "../../utils/logger";

const KEY = "worldexplorer_quiz_sessions";
const setItem = AsyncStorage.setItem as jest.Mock;
const removeItem = AsyncStorage.removeItem as jest.Mock;

const session = (score: number): Omit<QuizSession, "id"> => ({
  timestamp: Date.now(),
  difficulty: "easy",
  score,
  timeTaken: 1,
});

/** Holds the next call of a storage mock until released; then it runs for real. */
const hold = (mock: jest.Mock) => {
  const real = mock.getMockImplementation() as (...args: unknown[]) => Promise<void>;
  let release: () => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const gate = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = reject;
  });
  mock.mockImplementationOnce(async (...args: unknown[]) => {
    await gate;
    return real(...args);
  });
  return { release: () => release(), fail: (error: Error) => fail(error) };
};

const renderHistory = async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([{ id: "old", ...session(1) }]));
  const hook = renderHook(() => useQuizHistory(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QuizHistoryProvider>{children}</QuizHistoryProvider>
    ),
  });
  await act(async () => {});
  setItem.mockClear();
  removeItem.mockClear();
  return hook;
};

const storedScores = async () => {
  const raw = await AsyncStorage.getItem(KEY);
  return raw === null ? null : (JSON.parse(raw) as QuizSession[]).map((s) => s.score);
};

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(logger, "error").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("history writes apply in call order", () => {
  it("add then clear: the clear waits for the pending save and wins", async () => {
    const { result } = await renderHistory();
    const save = hold(setItem);
    let done: Promise<unknown> = Promise.resolve();
    await act(async () => {
      done = Promise.all([
        result.current.addQuizSession(session(2)),
        result.current.clearHistory(),
      ]);
    });
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(removeItem).not.toHaveBeenCalled();

    await act(async () => {
      save.release();
      await done;
    });
    expect(await storedScores()).toBeNull();
    expect(result.current.getSessions()).toEqual([]);
  });

  it("clear then add: the session added after the clear survives alone", async () => {
    const { result } = await renderHistory();
    const clear = hold(removeItem);
    let done: Promise<unknown> = Promise.resolve();
    await act(async () => {
      done = Promise.all([
        result.current.clearHistory(),
        result.current.addQuizSession(session(2)),
      ]);
    });
    // Nothing is emptied or saved while the removal is still pending.
    expect(setItem).not.toHaveBeenCalled();
    expect(result.current.getSessions().map((s) => s.score)).toEqual([1]);

    await act(async () => {
      clear.release();
      await done;
    });
    expect(await storedScores()).toEqual([2]);
    expect(result.current.getSessions().map((s) => s.score)).toEqual([2]);
  });

  it("a rejected clear rejects its caller and does not block or wipe later adds", async () => {
    const { result } = await renderHistory();
    const clear = hold(removeItem);
    let cleared: Promise<void> = Promise.resolve();
    let added: Promise<void> = Promise.resolve();
    let failure: unknown;
    await act(async () => {
      cleared = result.current.clearHistory().catch((error: unknown) => {
        failure = error;
      });
      added = result.current.addQuizSession(session(2));
    });

    await act(async () => {
      clear.fail(new Error("disk"));
      await Promise.all([cleared, added]);
    });
    expect(failure).toEqual(new Error("disk"));
    expect(await storedScores()).toEqual([1, 2]);
    expect(result.current.getSessions().map((s) => s.score)).toEqual([1, 2]);
  });
});
