import { useCallback } from "react";
import { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { usePreferences } from "../context/PreferencesContext";
import { motion } from "../theme/tokens";

type EnteringAnimation = ReturnType<ReturnType<typeof FadeInDown.delay>["duration"]>;

export interface UseMotion {
  /** True when the OS Reduce Motion setting or the in-app preference is on. */
  reduced: boolean;
  /** Staggered entering animation for list item `index`, or undefined when reduced. */
  entering: (index?: number) => EnteringAnimation | undefined;
}

export function useMotion(): UseMotion {
  const osReduced = useReducedMotion();
  const { reduceMotion, isLoaded } = usePreferences();
  // Until the stored preference is read, assume reduced so a user who turned
  // motion off never sees a flash of loops or entering animations.
  const reduced = osReduced || reduceMotion || !isLoaded;

  const entering = useCallback(
    (index = 0) =>
      reduced
        ? undefined
        : FadeInDown.delay(Math.min(index, motion.stagger.max) * motion.stagger.step).duration(
            motion.duration.enter,
          ),
    [reduced],
  );

  return { reduced, entering };
}
