import React from "react";
import { renderHook, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QuizHistoryProvider, useQuizHistory, type QuizSession } from "../QuizHistoryContext";

const STORAGE_KEY = "worldexplorer_quiz_sessions";

const renderHistory = async (stored: Array<Partial<QuizSession>> = []) => {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      stored.map((session, index) => ({
        id: `${index}`,
        timestamp: Date.now(),
        difficulty: "medium",
        timeTaken: 10,
        ...session,
      })),
    ),
  );
  const hook = renderHook(() => useQuizHistory(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QuizHistoryProvider>{children}</QuizHistoryProvider>
    ),
  });
  await act(async () => {});
  return hook;
};

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("best score", () => {
  it("reads a record without a total as one of 10 questions", async () => {
    const { result } = await renderHistory([{ score: 7 }, { score: 3 }]);

    expect(result.current.getStats().bestScore).toBe(70);
  });

  it("compares quizzes of different length by their percentage", async () => {
    const { result } = await renderHistory([
      { score: 7 },
      { score: 4, total: 5 },
      { score: 6, total: 10 },
    ]);

    expect(result.current.getStats().bestScore).toBe(80);
  });

  it("rounds the percentage", async () => {
    const { result } = await renderHistory([{ score: 2, total: 3 }]);

    expect(result.current.getStats().bestScore).toBe(67);
  });

  it("keeps the total of a new session in storage and after a reload", async () => {
    const first = await renderHistory();
    await act(async () => {
      await first.result.current.addQuizSession({
        timestamp: Date.now(),
        difficulty: "medium",
        score: 3,
        total: 3,
        timeTaken: 5,
      });
    });
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    expect(JSON.parse(stored!)).toEqual([expect.objectContaining({ score: 3, total: 3 })]);
    first.unmount();

    const reloaded = renderHook(() => useQuizHistory(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QuizHistoryProvider>{children}</QuizHistoryProvider>
      ),
    });
    await act(async () => {});

    expect(reloaded.result.current.getStats().bestScore).toBe(100);
  });
});
