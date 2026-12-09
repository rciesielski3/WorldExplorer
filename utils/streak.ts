import AsyncStorage from "@react-native-async-storage/async-storage";
import type { QuizSession } from "../context/QuizHistoryContext";
import { logger } from "./logger";

export const STREAK_MILESTONES = [7, 30, 100, 365] as const;

/** AsyncStorage key holding the highest milestone already celebrated. */
export const CELEBRATED_KEY = "streak_milestone_celebrated";

export interface MilestoneProgress {
  /** Next milestone to reach, or null once the last one is reached. */
  target: number | null;
  /** 0..1 inside the current segment (previous milestone to `target`). */
  progress: number;
}

// Local calendar day as a number; no UTC shift, same convention as calculateStreak.
const dayNumber = (d: Date): number =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Seven booleans, Monday first, telling whether a quiz was played on each
 * local calendar day of the week that contains `now`.
 */
export function getWeekActivity(sessions: QuizSession[], now: Date): boolean[] {
  const mondayOffset = (now.getDay() + 6) % 7;
  const played = new Set(sessions.map((s) => dayNumber(new Date(s.timestamp))));
  return Array.from({ length: 7 }, (_, i) =>
    played.has(
      dayNumber(new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + i)),
    ),
  );
}

const sanitize = (streak: number): number =>
  Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;

/** Highest milestone already reached by `streak`, or 0. */
export function reachedMilestone(streak: number): number {
  const s = sanitize(streak);
  return STREAK_MILESTONES.filter((m) => m <= s).pop() ?? 0;
}

export function nextMilestone(streak: number): MilestoneProgress {
  const s = sanitize(streak);
  const target = STREAK_MILESTONES.find((m) => m > s);
  if (target === undefined) return { target: null, progress: 1 };
  const previous = reachedMilestone(s);
  return { target, progress: (s - previous) / (target - previous) };
}

/** Stored value, or 0 when missing, corrupt, not a milestone, or storage fails. */
export async function readCelebratedMilestone(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(CELEBRATED_KEY);
    const value = Number(raw);
    return raw !== null && (STREAK_MILESTONES as readonly number[]).includes(value) ? value : 0;
  } catch (error) {
    logger.warn("Failed to read streak milestone", {
      context: "streak",
      timestamp: new Date().toISOString(),
      metadata: { error: error instanceof Error ? error.message : String(error) },
    });
    return 0;
  }
}

export async function writeCelebratedMilestone(milestone: number): Promise<void> {
  try {
    await AsyncStorage.setItem(CELEBRATED_KEY, String(milestone));
  } catch (error) {
    logger.warn("Failed to save streak milestone", {
      context: "streak",
      timestamp: new Date().toISOString(),
      metadata: { error: error instanceof Error ? error.message : String(error) },
    });
  }
}
