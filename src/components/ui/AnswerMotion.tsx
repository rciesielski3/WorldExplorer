import React, { useEffect } from "react";
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useMotion } from "../../../hooks/useMotion";
import { useScreenActive } from "../../../hooks/useScreenActive";
import { motion } from "../../../theme/tokens";

export type AnswerMotionKind = "shake" | "pulse" | null;

interface AnswerMotionProps {
  /** `shake` for a wrong answer, `pulse` for a correct one, `null` for none. */
  kind: AnswerMotionKind;
  children: React.ReactNode;
  style?: React.ComponentProps<typeof Animated.View>["style"];
}

const SHAKE_INPUT = motion.shake.offsets.map((_, i, all) => i / (all.length - 1));
const PULSE_INPUT = [0, 0.5, 1];

/**
 * One-shot feedback on an answer row. Runs on the UI thread, stops when the
 * screen loses focus or unmounts, and does nothing under reduced motion.
 */
export function AnswerMotion({ kind, children, style }: AnswerMotionProps) {
  const { reduced } = useMotion();
  const active = useScreenActive();
  const progress = useSharedValue(0);
  const play = kind !== null && !reduced;

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    if (!play) return;
    progress.value = withTiming(1, {
      duration: kind === "shake" ? motion.shake.duration : motion.duration.micro,
    });
    return () => cancelAnimation(progress);
  }, [play, kind, progress]);

  // A short one-shot is dropped, not resumed, when the screen is left.
  useEffect(() => {
    if (!active) {
      cancelAnimation(progress);
      progress.value = 0;
    }
  }, [active, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    if (kind === "shake") {
      return {
        transform: [
          {
            translateX: interpolate(
              progress.value,
              SHAKE_INPUT,
              [...motion.shake.offsets],
              Extrapolation.CLAMP,
            ),
          },
        ],
      };
    }
    if (kind === "pulse") {
      return {
        transform: [
          {
            scale: interpolate(
              progress.value,
              PULSE_INPUT,
              [1, motion.pulse.peak, 1],
              Extrapolation.CLAMP,
            ),
          },
        ],
      };
    }
    return {};
  });

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
