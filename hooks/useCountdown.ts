import { useEffect, useState } from "react";
import { useScreenActive } from "./useScreenActive";

export interface Countdown {
  hh: string;
  mm: string;
  ss: string;
  msLeft: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Time left until `target`, re-rendered once per second. The interval only
 * runs while the screen is focused and the app is in the foreground, and the
 * value is re-synced to the clock when ticking resumes. Never negative.
 */
export function useCountdown(target: Date): Countdown {
  const active = useScreenActive();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const msLeft = Math.max(0, target.getTime() - now);
  const total = Math.ceil(msLeft / 1000);
  return {
    hh: pad(Math.floor(total / 3600)),
    mm: pad(Math.floor((total % 3600) / 60)),
    ss: pad(total % 60),
    msLeft,
  };
}
