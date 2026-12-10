import { useEffect, useRef, useState } from "react";
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useMotion } from "./useMotion";
import { motion } from "../theme/tokens";

/**
 * Cross-fades a themed surface when its colors change (theme switch).
 *
 * The surface renders its new colors at once; `from` holds the previous value
 * so the caller can draw it on a layer on top that `fadeStyle` fades out. `from`
 * stays null until the first change and whenever motion is reduced (the new
 * colors then simply apply). `key` must change exactly when `value` does.
 */
export function useThemeFade<T>(value: T, key: string) {
  const { reduced } = useMotion();
  const latest = useRef({ key, value });
  const [from, setFromState] = useState<T | null>(null);
  // Mirrors `from` so a change can tell whether a fade is still running.
  const fading = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opacity = useSharedValue(0);

  const clearTimer = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => {
    const previous = latest.current;
    if (previous.key === key) return;
    latest.current = { key, value };
    clearTimer();
    if (reduced) {
      cancelAnimation(opacity);
      opacity.value = 0;
      fading.current = false;
      setFromState(null);
      return;
    }
    // Mid-fade the screen shows `old * o + previous * (1 - o)`. The overlay now
    // draws `previous`, so starting it at `1 - o` keeps the picture identical
    // instead of snapping back to a full-strength (stale) colour.
    cancelAnimation(opacity);
    const start = fading.current ? 1 - opacity.value : 1;
    fading.current = true;
    setFromState(previous.value);
    opacity.value = start;
    opacity.value = withTiming(0, { duration: motion.duration.enter });
    // The overlay must not outlive the fade (the UI-thread animation cannot unmount it).
    timer.current = setTimeout(() => {
      timer.current = null;
      fading.current = false;
      setFromState(null);
    }, motion.duration.enter);
  }, [key, value, reduced, opacity]);

  useEffect(
    () => () => {
      clearTimer();
      cancelAnimation(opacity);
    },
    [opacity],
  );

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return { from, fadeStyle };
}
