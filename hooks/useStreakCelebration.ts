import { useEffect, useRef, useState } from "react";
import { motion } from "../theme/tokens";
import {
  readCelebratedMilestone,
  reachedMilestone,
  writeCelebratedMilestone,
} from "../utils/streak";
import { useMotion } from "./useMotion";
import { useScreenActive } from "./useScreenActive";

/**
 * Returns the milestone (7 / 30 / 100 / 365) to celebrate right now, or null.
 * A milestone is celebrated once: the highest celebrated one is persisted
 * (`streak_milestone_celebrated`), a missing or corrupt value counts as 0.
 * Nothing plays under reduced motion or while the screen is not active; the
 * celebration then waits (it is not marked as seen). `celebrating` clears itself
 * after the celebrate duration.
 */
export function useStreakCelebration(streak: number): number | null {
  const { reduced } = useMotion();
  const active = useScreenActive();
  const [celebrating, setCelebrating] = useState<number | null>(null);
  // Highest milestone handled in this session; blocks a second run while the
  // async storage read of the first is still in flight.
  const handled = useRef(0);

  useEffect(() => {
    const reached = reachedMilestone(streak);
    if (reduced || !active || reached === 0 || reached <= handled.current) return;
    let cancelled = false;
    readCelebratedMilestone().then((done) => {
      if (cancelled) return;
      handled.current = Math.max(handled.current, done);
      if (reached <= handled.current) return;
      handled.current = reached;
      void writeCelebratedMilestone(reached);
      setCelebrating(reached);
    });
    return () => {
      cancelled = true;
    };
  }, [streak, reduced, active]);

  useEffect(() => {
    if (celebrating === null) return;
    const timer = setTimeout(() => setCelebrating(null), motion.duration.celebrate);
    return () => clearTimeout(timer);
  }, [celebrating]);

  return celebrating;
}
