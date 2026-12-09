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

  it("is stable across the whole hour on both sides of each boundary", () => {
    const expected: Array<[number, string]> = [
      [4, "greetingNight"],
      [5, "greetingMorning"],
      [11, "greetingMorning"],
      [12, "greetingAfternoon"],
      [17, "greetingAfternoon"],
      [18, "greetingEvening"],
    ];
    for (const [h, key] of expected) {
      for (const m of [0, 30, 59]) {
        const { result } = renderHook(() => useGreeting(at(h, m)));
        expect(result.current).toBe(key);
      }
    }
  });

  it("depends on the local hour, not the UTC hour", () => {
    // Local 04:30 on a date whose UTC hour is derived from the local one:
    // whatever the timezone offset, the key follows getHours().
    const d = new Date(2026, 5, 15, 4, 30, 0);
    const { result } = renderHook(() => useGreeting(d));
    expect(d.getHours()).toBe(4);
    expect(result.current).toBe("greetingNight");
    const noon = new Date(2026, 5, 15, 12, 0, 0);
    expect(renderHook(() => useGreeting(noon)).result.current).toBe("greetingAfternoon");
  });

  it("changes with the date passed on re-render (not memoised)", () => {
    const { result, rerender } = renderHook(({ d }: { d: Date }) => useGreeting(d), {
      initialProps: { d: at(4, 59) },
    });
    expect(result.current).toBe("greetingNight");
    rerender({ d: at(5, 0) });
    expect(result.current).toBe("greetingMorning");
  });

  it("uses the current time when no date is passed", () => {
    jest.useFakeTimers().setSystemTime(at(19, 30));
    try {
      const { result } = renderHook(() => useGreeting());
      expect(result.current).toBe("greetingEvening");
    } finally {
      jest.useRealTimers();
    }
  });
});
