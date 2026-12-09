import { renderHook } from "@testing-library/react-native";
import { useGreeting } from "../useGreeting";

const at = (h: number, m: number) => new Date(2026, 11, 9, h, m, 0);

describe("useGreeting", () => {
  it.each([
    [0, 0, "greetingNight"],
    [4, 59, "greetingNight"],
    [5, 0, "greetingMorning"],
    [11, 59, "greetingMorning"],
    [12, 0, "greetingAfternoon"],
    [17, 59, "greetingAfternoon"],
    [18, 0, "greetingEvening"],
    [23, 59, "greetingEvening"],
  ] as const)("%i:%i -> %s", (h, m, key) => {
    const { result } = renderHook(() => useGreeting(at(h, m)));
    expect(result.current).toBe(key);
  });

  it("uses the current time when no date is passed", () => {
    jest.useFakeTimers().setSystemTime(at(19, 30));
    const { result } = renderHook(() => useGreeting());
    expect(result.current).toBe("greetingEvening");
    jest.useRealTimers();
  });
});
