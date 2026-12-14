import { useEffect, useState } from "react";
import { useScreenActive } from "./useScreenActive";

export type GreetingKey =
  "greetingNight" | "greetingMorning" | "greetingAfternoon" | "greetingEvening";

/** Local hours at which the greeting changes; 24 is the next midnight. */
const BOUNDARY_HOURS = [5, 12, 18, 24];

const greetingFor = (date: Date): GreetingKey => {
  const hour = date.getHours();
  if (hour < 5) return "greetingNight";
  if (hour < 12) return "greetingMorning";
  if (hour < 18) return "greetingAfternoon";
  return "greetingEvening";
};

/**
 * i18n key for the local time of day: 0-4 night, 5-11 morning, 12-17 afternoon,
 * 18-23 evening. Without `now` it follows the clock: the caller re-renders at
 * each boundary while the screen is active, and catches up when it becomes
 * active again.
 *
 * The re-render at local midnight is part of the contract, not a side effect of
 * the greeting changing: HomeScreen relies on it to reload the daily challenge
 * and to roll over the week row and streak. Keep a boundary at 24:00.
 */
export function useGreeting(now?: Date): GreetingKey {
  const active = useScreenActive();
  const [tick, setTick] = useState(0);
  const followsClock = now === undefined;

  useEffect(() => {
    if (!followsClock || !active) return;
    const current = new Date();
    const next = new Date(current);
    next.setHours(BOUNDARY_HOURS.find((hour) => hour > current.getHours()) ?? 24, 0, 0, 0);
    const id = setTimeout(() => setTick((value) => value + 1), next.getTime() - current.getTime());
    return () => clearTimeout(id);
  }, [followsClock, active, tick]);

  return greetingFor(now ?? new Date());
}
