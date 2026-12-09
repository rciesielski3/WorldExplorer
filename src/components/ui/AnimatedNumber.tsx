import React, { useEffect, useRef, useState } from "react";
import { Text, TextProps } from "react-native";

import { useMotion } from "../../../hooks/useMotion";
import { motion } from "../../../theme/tokens";

export interface AnimatedNumberProps extends Omit<TextProps, "children"> {
  value: number;
  /** Formats every displayed value, including the intermediate ones. */
  format?: (n: number) => string;
  /** Count duration in ms. Defaults to the `celebrate` motion token. */
  duration?: number;
}

const defaultFormat = (n: number) => String(Math.round(n));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
// Coarse ticks (about 25 fps), so the text re-renders a few dozen times per
// count instead of once per frame.
const TICK_MS = 40;

/**
 * Counts to `value`. Under reduced motion it renders `format(value)` at once
 * and never starts a timer.
 */
export function AnimatedNumber({
  value: rawValue,
  format = defaultFormat,
  duration = motion.duration.celebrate,
  ...textProps
}: AnimatedNumberProps) {
  const value = Number.isFinite(rawValue) ? rawValue : 0;
  const { reduced } = useMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const current = useRef(shown);
  current.current = shown;
  // Read inside the effect without making a new duration restart (and stall) a run.
  const durationRef = useRef(duration);
  durationRef.current = duration;

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    // Already showing the value (also covers `reduced` flipping once preferences
    // load). Only the display decides this, never a flag set by an earlier run,
    // so a cleaned-up and re-run effect (StrictMode) still starts the count.
    if (current.current === value) return;
    const from = current.current;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - startedAt) / durationRef.current);
      if (t >= 1) {
        clearInterval(timer);
        setShown(value);
      } else {
        setShown(from + (value - from) * easeOutCubic(t));
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [value, reduced]);

  return (
    <Text accessibilityLabel={format(value)} {...textProps}>
      {format(shown)}
    </Text>
  );
}
