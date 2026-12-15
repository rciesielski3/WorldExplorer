import { useEffect, useState } from "react";
import { useScreenActive } from "./useScreenActive";

const MINUTE_MS = 60_000;

/**
 * The current time, re-rendered on each minute boundary. Ticking pauses while
 * the screen is blurred or the app is in the background, and catches up at once
 * when it resumes.
 */
export function useMinuteClock(): number {
  const active = useScreenActive();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      id = setTimeout(tick, MINUTE_MS - (current % MINUTE_MS));
    };
    tick();
    return () => clearTimeout(id);
  }, [active]);

  return now;
}
