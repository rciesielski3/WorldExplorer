export type GreetingKey =
  "greetingNight" | "greetingMorning" | "greetingAfternoon" | "greetingEvening";

/** i18n key for the local time of day: 0-4 night, 5-11 morning, 12-17 afternoon, 18-23 evening. */
export function useGreeting(now: Date = new Date()): GreetingKey {
  const hour = now.getHours();
  if (hour < 5) return "greetingNight";
  if (hour < 12) return "greetingMorning";
  if (hour < 18) return "greetingAfternoon";
  return "greetingEvening";
}
