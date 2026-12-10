import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setHapticsEnabledFlag } from "../utils/haptics";

const REDUCE_MOTION_KEY = "pref_reduce_motion";
const HAPTICS_KEY = "pref_haptics";

export interface PreferencesContextValue {
  reduceMotion: boolean;
  hapticsEnabled: boolean;
  setReduceMotion: (value: boolean) => Promise<void>;
  setHapticsEnabled: (value: boolean) => Promise<void>;
  isLoaded: boolean;
}

const defaultValue: PreferencesContextValue = {
  reduceMotion: false,
  hapticsEnabled: true,
  setReduceMotion: async () => {},
  setHapticsEnabled: async () => {},
  // No provider means nothing to wait for: defaults are final.
  isLoaded: true,
};

const PreferencesContext = createContext<PreferencesContextValue>(defaultValue);

/** Parses a stored JSON boolean; anything else (null, "yes", "1", broken JSON) yields the fallback. */
function parseBoolean(raw: string | null, fallback: boolean): boolean {
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "boolean" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

async function readBoolean(key: string, fallback: boolean): Promise<boolean> {
  try {
    return parseBoolean(await AsyncStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

/**
 * Reads the persisted in-app Reduce Motion preference without a provider (for
 * the app-level splash, which renders before PreferencesProvider mounts).
 * Missing, corrupt or unreadable values yield the default (false).
 */
export function readReduceMotionPreference(): Promise<boolean> {
  return readBoolean(REDUCE_MOTION_KEY, false);
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [reduceMotion, setReduceMotionState] = useState(false);
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  // Keys a setter already wrote; the initial load must not overwrite them with a stale stored value.
  const touched = useRef({ reduceMotion: false, haptics: false });

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [reduce, haptics] = await Promise.all([
        readBoolean(REDUCE_MOTION_KEY, false),
        readBoolean(HAPTICS_KEY, true),
      ]);
      if (!mounted) return;
      if (!touched.current.reduceMotion) setReduceMotionState(reduce);
      if (!touched.current.haptics) {
        setHapticsEnabledState(haptics);
        setHapticsEnabledFlag(haptics);
      }
      setIsLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setReduceMotion = useCallback(async (value: boolean) => {
    touched.current.reduceMotion = true;
    setReduceMotionState(value);
    try {
      await AsyncStorage.setItem(REDUCE_MOTION_KEY, JSON.stringify(value));
    } catch {
      // Keep the in-memory value; persisting is best effort.
    }
  }, []);

  const setHapticsEnabled = useCallback(async (value: boolean) => {
    touched.current.haptics = true;
    setHapticsEnabledState(value);
    setHapticsEnabledFlag(value);
    try {
      await AsyncStorage.setItem(HAPTICS_KEY, JSON.stringify(value));
    } catch {
      // Keep the in-memory value; persisting is best effort.
    }
  }, []);

  const value = useMemo(
    () => ({ reduceMotion, hapticsEnabled, setReduceMotion, setHapticsEnabled, isLoaded }),
    [reduceMotion, hapticsEnabled, setReduceMotion, setHapticsEnabled, isLoaded],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

/** Outside a provider this returns loaded defaults (motion on, haptics on, no persistence). */
export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
