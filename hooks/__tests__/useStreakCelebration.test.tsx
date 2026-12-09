import React from "react";
import { NavigationContext } from "@react-navigation/native";
import { act, renderHook } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useReducedMotion } from "react-native-reanimated";
import { useStreakCelebration } from "../useStreakCelebration";
import { CELEBRATED_KEY } from "../../utils/streak";
import { motion } from "../../theme/tokens";
import { logger } from "../../utils/logger";

type NavigationValue = NonNullable<React.ContextType<typeof NavigationContext>>;

/** Minimal navigation stub: only what useScreenActive touches. */
const makeNavigation = (focused: boolean) => {
  const handlers: Record<"focus" | "blur", Array<() => void>> = { focus: [], blur: [] };
  const stub = {
    isFocused: () => focused,
    addListener: (event: "focus" | "blur", handler: () => void) => {
      handlers[event].push(handler);
      return () => undefined;
    },
  };
  return {
    navigation: stub as unknown as NavigationValue,
    emit: (event: "focus" | "blur") => act(() => handlers[event].forEach((h) => h())),
  };
};
const withNavigation =
  (navigation: NavigationValue) =>
  ({ children }: { children: React.ReactNode }) =>
    React.createElement(NavigationContext.Provider, { value: navigation }, children);

const reduced = useReducedMotion as jest.Mock;
const flush = () =>
  act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });

describe("useStreakCelebration", () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    reduced.mockReturnValue(false);
    jest.spyOn(logger, "warn").mockImplementation(() => undefined);
    await AsyncStorage.clear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("celebrates a reached milestone once and persists it", async () => {
    const { result } = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(result.current).toBe(7);
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("7");
  });

  it("ends the celebration after the celebrate duration", async () => {
    const { result } = renderHook(() => useStreakCelebration(7));
    await flush();
    act(() => {
      jest.advanceTimersByTime(motion.duration.celebrate);
    });
    expect(result.current).toBeNull();
  });

  it("does not celebrate again after a remount", async () => {
    const first = renderHook(() => useStreakCelebration(7));
    await flush();
    first.unmount();
    const second = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(second.result.current).toBeNull();
  });

  it("celebrates the next milestone but not days in between", async () => {
    const { result, rerender } = renderHook(({ s }: { s: number }) => useStreakCelebration(s), {
      initialProps: { s: 7 },
    });
    await flush();
    act(() => {
      jest.advanceTimersByTime(motion.duration.celebrate);
    });
    rerender({ s: 8 });
    await flush();
    expect(result.current).toBeNull();
    rerender({ s: 30 });
    await flush();
    expect(result.current).toBe(30);
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("30");
  });

  it("records a milestone silently when the streak is already past it", async () => {
    const { result } = renderHook(() => useStreakCelebration(40));
    await flush();
    expect(result.current).toBeNull();
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("30");
  });

  it("celebrates when the streak is exactly on the milestone with nothing stored", async () => {
    const { result } = renderHook(() => useStreakCelebration(30));
    await flush();
    expect(result.current).toBe(30);
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("30");
  });

  it("ends the celebration when the screen loses focus mid-way", async () => {
    const { navigation, emit } = makeNavigation(true);
    const wrapper = withNavigation(navigation);
    const { result } = renderHook(() => useStreakCelebration(7), { wrapper });
    await flush();
    expect(result.current).toBe(7);
    emit("blur");
    expect(result.current).toBeNull();
  });

  it("waits on an unfocused screen without marking the milestone, then celebrates on focus", async () => {
    const { navigation, emit } = makeNavigation(false);
    const { result } = renderHook(() => useStreakCelebration(7), {
      wrapper: withNavigation(navigation),
    });
    await flush();
    expect(result.current).toBeNull();
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBeNull();
    emit("focus");
    await flush();
    expect(result.current).toBe(7);
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBe("7");
  });

  it("celebrates once reduced motion is switched off, having waited meanwhile", async () => {
    reduced.mockReturnValue(true);
    const { result, rerender } = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(result.current).toBeNull();
    reduced.mockReturnValue(false);
    rerender({});
    await flush();
    expect(result.current).toBe(7);
  });

  it("does not celebrate again when the same streak re-renders", async () => {
    const { result, rerender } = renderHook(() => useStreakCelebration(7));
    await flush();
    act(() => {
      jest.advanceTimersByTime(motion.duration.celebrate);
    });
    expect(result.current).toBeNull();
    rerender({});
    await flush();
    expect(result.current).toBeNull();
  });

  it("does nothing below the first milestone", async () => {
    const { result } = renderHook(() => useStreakCelebration(6));
    await flush();
    expect(result.current).toBeNull();
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBeNull();
  });

  it.each(["garbage", "{", "-1", "8"])("treats corrupt stored value %p as 0", async (raw) => {
    await AsyncStorage.setItem(CELEBRATED_KEY, raw);
    const { result } = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(result.current).toBe(7);
  });

  it("does not celebrate a milestone that was already celebrated", async () => {
    await AsyncStorage.setItem(CELEBRATED_KEY, "30");
    const { result } = renderHook(() => useStreakCelebration(30));
    await flush();
    expect(result.current).toBeNull();
  });

  it("does not crash when storage fails and still celebrates", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("boom"));
    const { result } = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(result.current).toBe(7);
  });

  it("neither celebrates nor marks the milestone under reduced motion", async () => {
    reduced.mockReturnValue(true);
    const { result } = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(result.current).toBeNull();
    expect(await AsyncStorage.getItem(CELEBRATED_KEY)).toBeNull();
  });

  it("clears its timer on unmount", async () => {
    const setSpy = jest.spyOn(global, "setTimeout");
    const clearSpy = jest.spyOn(global, "clearTimeout");
    const { result, unmount } = renderHook(() => useStreakCelebration(7));
    await flush();
    expect(result.current).toBe(7);
    const call = setSpy.mock.calls.findIndex(([, ms]) => ms === motion.duration.celebrate);
    expect(call).toBeGreaterThanOrEqual(0);
    const id = setSpy.mock.results[call].value;
    unmount();
    expect(clearSpy).toHaveBeenCalledWith(id);
  });
});
