import { useEffect, useRef, useState } from "react";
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
 * `onExpire` is called when `target` has been reached.
 */
export function useCountdown(target: Date, onExpire?: () => void): Countdown {
  const active = useScreenActive();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const msLeft = Math.max(0, target.getTime() - now);

  // Fires once per target when it is reached, including when ticking resumes
  // after the target passed while the screen was inactive.
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  useEffect(() => {
    if (msLeft === 0) onExpireRef.current?.();
  }, [msLeft, target]);

  const total = Math.ceil(msLeft / 1000);
  return {
    hh: pad(Math.floor(total / 3600)),
    mm: pad(Math.floor((total % 3600) / 60)),
    ss: pad(total % 60),
    msLeft,
  };
}
