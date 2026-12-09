import React from "react";
import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";
import { NavigationContext } from "@react-navigation/native";
import { useCountdown } from "../useCountdown";

type Handler = () => void;

const makeNavigation = () => {
  const handlers: Record<string, Set<Handler>> = { focus: new Set(), blur: new Set() };
  let focused = true;
  const navigation = {
    isFocused: () => focused,
    addListener: (event: string, handler: Handler) => {
      handlers[event].add(handler);
      return () => handlers[event].delete(handler);
    },
  };
  const emit = (event: "focus" | "blur") => {
    focused = event === "focus";
    act(() => handlers[event].forEach((h) => h()));
  };
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(
      NavigationContext.Provider,
      { value: navigation as unknown as React.ContextType<typeof NavigationContext> },
      children,
    );
  return { wrapper, emit, handlers };
};

describe("useCountdown", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 9, 12, 0, 0));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const targetIn = (s: number) => new Date(Date.now() + s * 1000);

  it("formats the remaining time and ticks once per second", () => {
    const target = targetIn(61);
    const { result } = renderHook(() => useCountdown(target));
    expect(result.current).toMatchObject({ hh: "00", mm: "01", ss: "01", msLeft: 61000 });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(result.current).toMatchObject({ hh: "00", mm: "01", ss: "00" });
  });

  it("pads hours and handles more than a day", () => {
    const target = targetIn(3600 * 25 + 5);
    const { result } = renderHook(() => useCountdown(target));
    expect(result.current).toMatchObject({ hh: "25", mm: "00", ss: "05" });
  });

  it("returns zeros, not negatives, at and after the target", () => {
    const target = targetIn(2);
    const { result } = renderHook(() => useCountdown(target));
    act(() => {
      jest.advanceTimersByTime(10_000);
    });
    expect(result.current).toEqual({ hh: "00", mm: "00", ss: "00", msLeft: 0 });
  });

  it("schedules no timer after unmount", () => {
    const { unmount } = renderHook(() => useCountdown(targetIn(61)));
    expect(jest.getTimerCount()).toBe(1);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("stops ticking while the screen is blurred and resumes (re-synced) on focus", () => {
    const { wrapper, emit, handlers } = makeNavigation();
    const target = targetIn(61);
    const { result, unmount } = renderHook(() => useCountdown(target), { wrapper });
    expect(jest.getTimerCount()).toBe(1);

    emit("blur");
    expect(jest.getTimerCount()).toBe(0);
    const frozen = result.current.msLeft;
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(result.current.msLeft).toBe(frozen);

    emit("focus");
    expect(jest.getTimerCount()).toBe(1);
    expect(result.current.msLeft).toBe(frozen - 5000);

    unmount();
    expect(jest.getTimerCount()).toBe(0);
    expect(handlers.focus.size).toBe(0);
    expect(handlers.blur.size).toBe(0);
  });

  it("stops ticking while the app is in the background", () => {
    let listener: ((state: string) => void) | undefined;
    const remove = jest.fn();
    const spy = jest.spyOn(AppState, "addEventListener").mockImplementation(((
      _event: string,
      cb: (state: string) => void,
    ) => {
      listener = cb;
      return { remove };
    }) as never);
    const { unmount } = renderHook(() => useCountdown(targetIn(61)));
    expect(jest.getTimerCount()).toBe(1);
    act(() => listener?.("background"));
    expect(jest.getTimerCount()).toBe(0);
    act(() => listener?.("active"));
    expect(jest.getTimerCount()).toBe(1);
    unmount();
    expect(remove).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("calls onExpire once when the target is reached", () => {
    const onExpire = jest.fn();
    const target = targetIn(2);
    renderHook(() => useCountdown(target, onExpire));
    expect(onExpire).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("calls onExpire on resume when the target passed while the screen was blurred", () => {
    const { wrapper, emit } = makeNavigation();
    const onExpire = jest.fn();
    const target = targetIn(10);
    renderHook(() => useCountdown(target, onExpire), { wrapper });
    emit("blur");
    act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(onExpire).not.toHaveBeenCalled();
    emit("focus");
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("is zero exactly at the target and counts down to it second by second", () => {
    const target = targetIn(2);
    const { result } = renderHook(() => useCountdown(target));
    expect(result.current.ss).toBe("02");
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(result.current).toMatchObject({ ss: "01", msLeft: 1000 });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(result.current).toEqual({ hh: "00", mm: "00", ss: "00", msLeft: 0 });
  });

  it("is already zero (and expires on mount) when the target is in the past", () => {
    const onExpire = jest.fn();
    const target = new Date(Date.now() - 5000);
    const { result } = renderHook(() => useCountdown(target, onExpire));
    expect(result.current).toEqual({ hh: "00", mm: "00", ss: "00", msLeft: 0 });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("is zero when target equals now", () => {
    const onExpire = jest.fn();
    const { result } = renderHook(() => useCountdown(new Date(Date.now()), onExpire));
    expect(result.current.msLeft).toBe(0);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("does not call onExpire while time is left", () => {
    const onExpire = jest.fn();
    renderHook(() => useCountdown(targetIn(100), onExpire));
    act(() => {
      jest.advanceTimersByTime(50_000);
    });
    expect(onExpire).not.toHaveBeenCalled();
  });

  it("does not call onExpire again on later ticks after expiry", () => {
    const onExpire = jest.fn();
    const target = targetIn(1);
    renderHook(() => useCountdown(target, onExpire));
    act(() => {
      jest.advanceTimersByTime(10_000);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("rounds a partial second up so the display never shows 00 before the target", () => {
    const { result } = renderHook(() => useCountdown(new Date(Date.now() + 1500)));
    expect(result.current).toMatchObject({ ss: "02", msLeft: 1500 });
    const { result: r2 } = renderHook(() => useCountdown(new Date(Date.now() + 1)));
    expect(r2.current.ss).toBe("01");
  });

  it("recomputes from the new target and re-arms onExpire when the target changes", () => {
    const onExpire = jest.fn();
    const first = targetIn(1);
    const { result, rerender } = renderHook(
      ({ target }: { target: Date }) => useCountdown(target, onExpire),
      { initialProps: { target: first } },
    );
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(result.current.msLeft).toBe(0);

    const second = new Date(Date.now() + 3 * 3600 * 1000);
    rerender({ target: second });
    expect(result.current).toMatchObject({ hh: "03", mm: "00", ss: "00" });
    expect(onExpire).toHaveBeenCalledTimes(1);

    act(() => {
      jest.advanceTimersByTime(3 * 3600 * 1000);
    });
    expect(onExpire).toHaveBeenCalledTimes(2);
  });

  it("keeps a single interval across a target change", () => {
    const { rerender } = renderHook(({ target }: { target: Date }) => useCountdown(target), {
      initialProps: { target: targetIn(60) },
    });
    rerender({ target: targetIn(120) });
    expect(jest.getTimerCount()).toBe(1);
  });

  it("calls the latest onExpire callback, not the one from the first render", () => {
    const stale = jest.fn();
    const fresh = jest.fn();
    const target = targetIn(2);
    const { rerender } = renderHook(({ cb }: { cb: () => void }) => useCountdown(target, cb), {
      initialProps: { cb: stale },
    });
    rerender({ cb: fresh });
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(stale).not.toHaveBeenCalled();
    expect(fresh).toHaveBeenCalledTimes(1);
  });

  it("unmounting between ticks leaves nothing running and later time does not throw or expire", () => {
    const onExpire = jest.fn();
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const target = targetIn(3);
    const { unmount } = renderHook(() => useCountdown(target, onExpire));
    act(() => {
      jest.advanceTimersByTime(1500);
    });
    unmount();
    expect(jest.getTimerCount()).toBe(0);
    act(() => {
      jest.advanceTimersByTime(10_000);
    });
    expect(onExpire).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
