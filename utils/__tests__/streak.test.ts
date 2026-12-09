import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CELEBRATED_KEY,
  getWeekActivity,
  nextMilestone,
  readCelebratedMilestone,
  reachedMilestone,
  writeCelebratedMilestone,
} from "../streak";
import type { QuizSession } from "../../context/QuizHistoryContext";

const session = (timestamp: number): QuizSession => ({
  id: String(timestamp),
  timestamp,
  difficulty: "easy",
  score: 5,
  timeTaken: 10,
});

// Local-time constructors: month is 0-based. 2026-12-09 is a Wednesday.
const NOW = new Date(2026, 11, 9, 12, 0, 0);

describe("getWeekActivity", () => {
  it("marks Tuesday and Wednesday of the current week, Monday first", () => {
    const sessions = [session(new Date(2026, 11, 8, 10).getTime()), session(NOW.getTime())];
    expect(getWeekActivity(sessions, NOW)).toEqual([false, true, true, false, false, false, false]);
  });

  it("returns seven false entries for no sessions", () => {
    expect(getWeekActivity([], NOW)).toEqual(Array(7).fill(false));
  });

  it("counts a session at 23:59 for its own local day and 00:01 for the next", () => {
    const late = session(new Date(2026, 11, 8, 23, 59).getTime()); // Tue
    const early = session(new Date(2026, 11, 10, 0, 1).getTime()); // Thu
    const week = getWeekActivity([late, early], new Date(2026, 11, 10, 8));
    expect(week).toEqual([false, true, false, true, false, false, false]);
  });

  it("starts the week on Monday when today is Sunday and ignores other weeks", () => {
    const sunday = new Date(2026, 11, 13, 9); // Sun 13 Dec
    const prevSunday = session(new Date(2026, 11, 6, 9).getTime());
    const monday = session(new Date(2026, 11, 7, 9).getTime());
    const nextMonday = session(new Date(2026, 11, 14, 0, 1).getTime());
    expect(getWeekActivity([prevSunday, monday, nextMonday], sunday)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("maps sessions to the right Monday-first days across a spring-forward week", () => {
    // US DST starts Sun 8 Mar 2026 (23-hour day); the week of Mon 2 Mar contains it.
    // Where the TZ has no DST this still holds: days are local-date based.
    const now = new Date(2026, 2, 8, 12);
    const mon = session(new Date(2026, 2, 2, 0, 30).getTime());
    const sun = session(new Date(2026, 2, 8, 23, 30).getTime());
    const nextMon = session(new Date(2026, 2, 9, 0, 30).getTime());
    expect(getWeekActivity([mon, sun, nextMon], now)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it("ignores sessions with NaN, infinite or non-numeric timestamps", () => {
    const bad = [
      session(NaN),
      session(Infinity),
      session(-Infinity),
      session("yesterday" as unknown as number),
    ];
    expect(getWeekActivity(bad, NOW)).toEqual(Array(7).fill(false));
    // Valid sessions still count next to the bad ones.
    expect(getWeekActivity([...bad, session(NOW.getTime())], NOW)).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it("does not mark days of a future week for sessions dated after the current week", () => {
    const future = session(new Date(2026, 11, 14, 9).getTime()); // next Monday
    const farFuture = session(new Date(2030, 0, 1).getTime());
    expect(getWeekActivity([future, farFuture], NOW)).toEqual(Array(7).fill(false));
  });

  it("is correct across a month and year boundary", () => {
    const now = new Date(2027, 0, 1, 9); // Fri 1 Jan 2027
    const mon = session(new Date(2026, 11, 28, 9).getTime());
    expect(getWeekActivity([mon], now)).toEqual([true, false, false, false, false, false, false]);
  });
});

describe("nextMilestone", () => {
  it.each([
    [0, { target: 7, progress: 0 }],
    [6, { target: 7, progress: 6 / 7 }],
    [7, { target: 30, progress: 0 }],
    [365, { target: null, progress: 1 }],
    [1000, { target: null, progress: 1 }],
  ])("nextMilestone(%p)", (streak, expected) => {
    expect(nextMilestone(streak)).toEqual(expected);
  });

  it("measures progress inside the current segment", () => {
    const { target, progress } = nextMilestone(18);
    expect(target).toBe(30);
    expect(progress).toBeCloseTo(11 / 23);
  });

  it("treats negative, NaN and infinite input as 0", () => {
    expect(nextMilestone(-3)).toEqual({ target: 7, progress: 0 });
    expect(nextMilestone(NaN)).toEqual({ target: 7, progress: 0 });
    expect(nextMilestone(Infinity)).toEqual({ target: 7, progress: 0 });
    expect(nextMilestone(-Infinity)).toEqual({ target: 7, progress: 0 });
  });

  it("floors a fractional streak", () => {
    expect(nextMilestone(6.9)).toEqual({ target: 7, progress: 6 / 7 });
  });

  it("stays within 0..1 for every streak up to the last milestone", () => {
    for (let s = 0; s <= 400; s++) {
      const { progress } = nextMilestone(s);
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(1);
    }
  });
});

describe("reachedMilestone", () => {
  it.each([
    [0, 0],
    [6, 0],
    [7, 7],
    [29, 7],
    [30, 30],
    [400, 365],
    [-1, 0],
    [NaN, 0],
    [Infinity, 0],
    [29.9, 7],
  ])("reachedMilestone(%p) = %p", (streak, expected) => {
    expect(reachedMilestone(streak)).toBe(expected);
  });
});

describe("celebrated milestone storage", () => {
  beforeEach(() => AsyncStorage.clear());

  it("is 0 when nothing is stored", async () => {
    expect(await readCelebratedMilestone()).toBe(0);
  });

  it.each(["not-json", "{}", "-5", "7.5", "8", "NaN", ""])("treats %p as 0", async (raw) => {
    await AsyncStorage.setItem(CELEBRATED_KEY, raw);
    expect(await readCelebratedMilestone()).toBe(0);
  });

  it.each(["7", "30", "100", "365"])("accepts the stored milestone %p", async (raw) => {
    await AsyncStorage.setItem(CELEBRATED_KEY, raw);
    expect(await readCelebratedMilestone()).toBe(Number(raw));
  });

  it.each(["0", "1000", "null", "undefined", "Infinity"])("treats %p as 0", async (raw) => {
    await AsyncStorage.setItem(CELEBRATED_KEY, raw);
    expect(await readCelebratedMilestone()).toBe(0);
  });

  it("round-trips a milestone", async () => {
    await writeCelebratedMilestone(30);
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("30");
    expect(await readCelebratedMilestone()).toBe(30);
  });

  it("does not throw when storage fails", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("boom"));
    jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("boom"));
    await expect(readCelebratedMilestone()).resolves.toBe(0);
    await expect(writeCelebratedMilestone(7)).resolves.toBeUndefined();
  });
});
