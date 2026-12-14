import React, { ReactNode, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "../utils/logger";

export interface QuizSession {
  id: string;
  timestamp: number;
  difficulty: "easy" | "medium" | "hard";
  /** Number of correct answers. */
  score: number;
  /** Number of questions. Records saved without it had `DEFAULT_TOTAL`. */
  total?: number;
  timeTaken: number;
}

/** Every released quiz had 10 questions before `total` was stored. */
const DEFAULT_TOTAL = 10;

/** Share of correct answers, never above 100 (a stored score can exceed its total). */
export const toPercentage = ({ score, total }: QuizSession) =>
  Math.min(100, Math.round((score / (total ?? DEFAULT_TOTAL)) * 100));

export interface UserStats {
  totalQuizzes: number;
  currentStreak: number;
  bestScore: number;
  lastQuizDate: number;
}

export interface QuizHistoryContextType {
  addQuizSession: (session: Omit<QuizSession, "id">) => Promise<void>;
  getStats: () => UserStats;
  getSessions: () => QuizSession[];
  clearHistory: () => Promise<void>;
  isLoading: boolean;
}

const QuizHistoryContext = React.createContext<QuizHistoryContextType>({
  addQuizSession: async () => {},
  getStats: () => ({
    totalQuizzes: 0,
    currentStreak: 0,
    bestScore: 0,
    lastQuizDate: 0,
  }),
  getSessions: () => [],
  clearHistory: async () => {},
  isLoading: true,
});

export const useQuizHistory = () => {
  const context = React.useContext(QuizHistoryContext);
  if (!context) {
    throw new Error("useQuizHistory must be used within QuizHistoryProvider");
  }
  return context;
};

const QUIZ_SESSIONS_STORAGE_KEY = "worldexplorer_quiz_sessions";

/**
 * Format a timestamp as a local (device timezone) `YYYY-MM-DD` key. Using
 * local calendar days (rather than `toISOString()`, which is UTC) avoids
 * off-by-one errors for users not on UTC.
 */
function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

/** Parse a `YYYY-MM-DD` key back into a local-midnight Date. */
function parseLocalDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Calculate the current streak: consecutive local-calendar days (ending
 * today or yesterday) with at least one quiz session.
 *
 * If the most recent session isn't from today or yesterday, the streak has
 * been broken and this returns 0.
 */
export function calculateStreak(sessions: QuizSession[]): number {
  if (sessions.length === 0) return 0;

  const uniqueDateKeys = Array.from(new Set(sessions.map((s) => toLocalDateKey(s.timestamp)))).sort(
    (a, b) => (a < b ? 1 : a > b ? -1 : 0),
  );

  const todayKey = toLocalDateKey(Date.now());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday.getTime());

  const mostRecentKey = uniqueDateKeys[0];
  if (mostRecentKey !== todayKey && mostRecentKey !== yesterdayKey) {
    return 0;
  }

  let streak = 1;
  let cursor = parseLocalDateKey(mostRecentKey);
  for (let i = 1; i < uniqueDateKeys.length; i++) {
    const expectedPrevDay = new Date(cursor);
    expectedPrevDay.setDate(expectedPrevDay.getDate() - 1);
    const expectedPrevDayKey = toLocalDateKey(expectedPrevDay.getTime());

    if (uniqueDateKeys[i] === expectedPrevDayKey) {
      streak++;
      cursor = expectedPrevDay;
    } else {
      break;
    }
  }

  return streak;
}

const isSession = (value: unknown): value is QuizSession =>
  typeof value === "object" &&
  value !== null &&
  Number.isFinite((value as QuizSession).timestamp) &&
  Number.isFinite((value as QuizSession).score) &&
  // A missing total means the legacy 10; anything else must be a positive number
  // so the percentage can never be NaN or Infinity.
  ((value as QuizSession).total === undefined ||
    (Number.isFinite((value as QuizSession).total) &&
      ((value as QuizSession).total as number) > 0));

/** Keeps the well-formed sessions of a stored value; anything else yields none. */
const parseStoredSessions = (value: unknown): QuizSession[] =>
  Array.isArray(value) ? value.filter(isSession) : [];

export const QuizHistoryProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [sessions, setSessions] = useState<QuizSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Latest committed list. Writers build on it instead of the render closure.
  const sessionsRef = useRef<QuizSession[]>([]);
  // Pending while the initial load runs. A write waits for it, so it builds on
  // the loaded history instead of being overwritten by it (or saved over it).
  const loadPromiseRef = useRef<Promise<void> | null>(null);
  // Set when reading the stored sessions threw (not when they are merely corrupt).
  // The stored value may be valid, so nothing is written until a retry reads it.
  const readFailedRef = useRef(false);
  // Tail of the write queue. It never rejects, so one failed write cannot block the next.
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  /** Runs storage writes one at a time, in call order. */
  const enqueueWrite = React.useCallback((write: () => Promise<void>): Promise<void> => {
    const result = writeQueueRef.current.then(write);
    writeQueueRef.current = result.catch(() => undefined);
    return result;
  }, []);

  // Load sessions from AsyncStorage on mount
  useEffect(() => {
    const loadSessions = async () => {
      try {
        const stored = await AsyncStorage.getItem(QUIZ_SESSIONS_STORAGE_KEY);
        if (stored) {
          // A value of the wrong shape counts as no history; it stays in
          // storage untouched until a new session is saved.
          const loaded = parseStoredSessions(JSON.parse(stored));
          sessionsRef.current = loaded;
          setSessions(loaded);
        }
      } catch (error) {
        readFailedRef.current = true;
        logger.error("Failed to load quiz sessions", {
          context: "QuizHistoryContext",
          timestamp: new Date().toISOString(),
          metadata: {
            error: error instanceof Error ? error.message : String(error),
          },
        });
      }
      setIsLoading(false);
    };
    const pending: Promise<void> = loadSessions().then(() => {
      // Under StrictMode the effect runs twice; only the latest load may clear the ref.
      if (loadPromiseRef.current === pending) {
        loadPromiseRef.current = null;
      }
    });
    loadPromiseRef.current = pending;
  }, []);

  /**
   * Calculate stats based on current sessions
   */
  const calculateStats = React.useCallback((sessionsData: QuizSession[]): UserStats => {
    if (sessionsData.length === 0) {
      return {
        totalQuizzes: 0,
        currentStreak: 0,
        bestScore: 0,
        lastQuizDate: 0,
      };
    }

    const bestScore = Math.max(...sessionsData.map(toPercentage));
    const lastQuizDate = Math.max(...sessionsData.map((s) => s.timestamp));
    const currentStreak = calculateStreak(sessionsData);

    return {
      totalQuizzes: sessionsData.length,
      currentStreak,
      bestScore,
      lastQuizDate,
    };
  }, []);

  /**
   * Sync quiz sessions to Firebase (non-blocking, warns on failure)
   */
  const syncToFirebase = React.useCallback(async (sessionsData: QuizSession[]) => {
    try {
      // Placeholder for Firebase sync
      // TODO: Implement Firebase sync when auth is integrated
      const userId = "user-123";
      // const db = getFirestore();
      // const userQuizzesRef = collection(db, 'users', userId, 'quizSessions');
      // for (const session of sessionsData) {
      //   await setDoc(doc(userQuizzesRef, session.id), session);
      // }
      logger.info("Quiz sessions synced to Firebase", {
        context: "QuizHistoryContext",
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.warn("Failed to sync quiz sessions to Firebase", {
        context: "QuizHistoryContext",
        timestamp: new Date().toISOString(),
        metadata: {
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  }, []);

  /**
   * Add a quiz session with auto-generated ID
   */
  const addQuizSession = React.useCallback(
    (session: Omit<QuizSession, "id">): Promise<void> => {
      const newSession: QuizSession = {
        ...session,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      };

      return enqueueWrite(async () => {
        if (loadPromiseRef.current) {
          await loadPromiseRef.current;
        }
        // After a failed read, try once more: the stored history may be valid and
        // must not be replaced by one built from empty state.
        let writable = true;
        if (readFailedRef.current) {
          try {
            const stored = await AsyncStorage.getItem(QUIZ_SESSIONS_STORAGE_KEY);
            const known = new Set(sessionsRef.current.map((s) => s.id));
            let fromStorage: QuizSession[] = [];
            try {
              fromStorage = stored ? parseStoredSessions(JSON.parse(stored)) : [];
            } catch {
              // Readable but corrupt: nothing to keep, same as on a normal load.
            }
            sessionsRef.current = [
              ...fromStorage.filter((s) => !known.has(s.id)),
              ...sessionsRef.current,
            ];
            readFailedRef.current = false;
          } catch {
            writable = false;
          }
        }
        const updated = [...sessionsRef.current, newSession];
        sessionsRef.current = updated;
        setSessions(updated);

        try {
          if (writable) {
            await AsyncStorage.setItem(QUIZ_SESSIONS_STORAGE_KEY, JSON.stringify(updated));
          }
        } catch (error) {
          logger.error("Failed to save quiz session", {
            context: "QuizHistoryContext",
            timestamp: new Date().toISOString(),
            metadata: {
              error: error instanceof Error ? error.message : String(error),
            },
          });
        }

        // Sync to Firebase (non-blocking)
        void syncToFirebase(updated);
      });
    },
    [enqueueWrite, syncToFirebase],
  );

  /**
   * Get current user stats
   */
  const getStats = React.useCallback((): UserStats => {
    return calculateStats(sessions);
  }, [calculateStats, sessions]);

  /**
   * Get all quiz sessions
   */
  const getSessions = React.useCallback((): QuizSession[] => {
    return [...sessions];
  }, [sessions]);

  /**
   * Clear all quiz history
   */
  const clearHistory = React.useCallback(
    (): Promise<void> =>
      enqueueWrite(async () => {
        if (loadPromiseRef.current) {
          await loadPromiseRef.current;
        }
        try {
          // The list is only emptied once the stored copy is gone, so the two never disagree.
          await AsyncStorage.removeItem(QUIZ_SESSIONS_STORAGE_KEY);
          sessionsRef.current = [];
          setSessions([]);
        } catch (error) {
          logger.error("Failed to clear quiz history", {
            context: "QuizHistoryContext",
            timestamp: new Date().toISOString(),
            metadata: {
              error: error instanceof Error ? error.message : String(error),
            },
          });
          throw error;
        }
      }),
    [enqueueWrite],
  );

  const value = React.useMemo(
    () => ({
      addQuizSession,
      getStats,
      getSessions,
      clearHistory,
      isLoading,
    }),
    [addQuizSession, getStats, getSessions, clearHistory, isLoading],
  );

  return <QuizHistoryContext.Provider value={value}>{children}</QuizHistoryContext.Provider>;
};
