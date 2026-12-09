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
  const [from, setFrom] = useState<T | null>(null);
  const opacity = useSharedValue(0);

  useEffect(() => {
    const previous = latest.current;
    if (previous.key === key) return;
    latest.current = { key, value };
    cancelAnimation(opacity);
    if (reduced) {
      opacity.value = 0;
      setFrom(null);
      return;
    }
    setFrom(previous.value);
    opacity.value = 1;
    opacity.value = withTiming(0, { duration: motion.duration.enter });
  }, [key, value, reduced, opacity]);

  useEffect(() => () => cancelAnimation(opacity), [opacity]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return { from, fadeStyle };
}
