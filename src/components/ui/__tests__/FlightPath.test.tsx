import React from "react";
import { act } from "@testing-library/react-native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { AppState } from "react-native";
import { NavigationContext } from "@react-navigation/native";
import { FlightPath } from "../FlightPath";
import { renderWithTheme } from "./renderWithTheme";

const path: React.ComponentProps<typeof FlightPath>["path"] = [
  { x: 250, y: 100 },
  { x: 290, y: 20 },
  { x: 160, y: -10 },
  { x: 30, y: 70 },
];

const makeNavigation = (focused: boolean) => {
  const handlers: Record<string, Array<() => void>> = { focus: [], blur: [] };
  return {
    navigation: {
      isFocused: () => focused,
      addListener: (event: string, h: () => void) => {
        handlers[event].push(h);
        return () => undefined;
      },
    },
    emit: (event: "focus" | "blur") => act(() => handlers[event].forEach((h) => h())),
  };
};

const renderFlight = (navigation: unknown) =>
  renderWithTheme(
    <NavigationContext.Provider value={navigation as never}>
      <FlightPath width={320} height={300} path={path} origin={path[0]} />
    </NavigationContext.Provider>,
  );

describe("FlightPath", () => {
  beforeEach(() => jest.clearAllMocks());

  it("loops one 5.6 s cycle while the screen is focused", async () => {
    await renderFlight(makeNavigation(true).navigation);
    expect(withTiming).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 5600 }));
    expect(withRepeat).toHaveBeenCalledWith(expect.anything(), -1, false);
  });

  it("does not start the loop on an unfocused screen, and stops it on blur", async () => {
    const { navigation, emit } = makeNavigation(false);
    await renderFlight(navigation);
    expect(withRepeat).not.toHaveBeenCalled();

    emit("focus");
    expect(withRepeat).toHaveBeenCalledTimes(1);

    (cancelAnimation as jest.Mock).mockClear();
    emit("blur");
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("cancels the running loop when unmounted", async () => {
    const { unmount } = await renderFlight(makeNavigation(true).navigation);
    (cancelAnimation as jest.Mock).mockClear();
    unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("does not restart the loop on a repeated blur, and restarts exactly once per focus", async () => {
    const { navigation, emit } = makeNavigation(true);
    await renderFlight(navigation);
    expect(withRepeat).toHaveBeenCalledTimes(1);
    emit("blur");
    emit("blur");
    expect(withRepeat).toHaveBeenCalledTimes(1);
    emit("focus");
    expect(withRepeat).toHaveBeenCalledTimes(2);
  });

  it("pauses when the app goes to the background and resumes when it returns", async () => {
    let listener: ((state: string) => void) | undefined;
    const spy = jest.spyOn(AppState, "addEventListener").mockImplementation(((
      _e: string,
      cb: (state: string) => void,
    ) => {
      listener = cb;
      return { remove: jest.fn() };
    }) as never);
    await renderFlight(makeNavigation(true).navigation);
    expect(withRepeat).toHaveBeenCalledTimes(1);
    (cancelAnimation as jest.Mock).mockClear();
    act(() => listener?.("background"));
    expect(cancelAnimation).toHaveBeenCalled();
    act(() => listener?.("active"));
    expect(withRepeat).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("is hidden from accessibility and does not intercept touches", async () => {
    const { findByTestId } = await renderFlight(makeNavigation(true).navigation);
    const layer = await findByTestId("flight-path", { includeHiddenElements: true });
    expect(layer.props.pointerEvents).toBe("none");
    expect(layer.props.accessibilityElementsHidden).toBe(true);
    expect(layer.props.importantForAccessibility).toBe("no-hide-descendants");
  });

  describe("animated styles (worklets evaluated at fixed progress)", () => {
    type Style = {
      opacity: number;
      transform: Array<Record<string, number | string>>;
    };

    const stylesAt = async (progress: number) => {
      jest.clearAllMocks();
      await renderFlight(makeNavigation(true).navigation);
      // The first shared value of the render is FlightPath's progress.
      const sv = (useSharedValue as jest.Mock).mock.results[0].value as { value: number };
      sv.value = progress;
      const calls = (useAnimatedStyle as jest.Mock).mock.calls;
      const results = calls.map(([fn]) => fn() as Style);
      const plane = results.find((r) => r.transform.some((t) => "rotate" in t))!;
      const ping = results.find((r) => !r.transform.some((t) => "rotate" in t))!;
      const num = (style: Style, key: string) =>
        style.transform.find((t) => key in t)![key] as number;
      return { plane, ping, num };
    };

    it("starts invisible at the origin and ends invisible at the destination", async () => {
      const start = await stylesAt(0);
      expect(start.plane.opacity).toBe(0);
      expect(start.num(start.plane, "translateX")).toBeCloseTo(path[0].x - 12, 6);
      expect(start.num(start.plane, "translateY")).toBeCloseTo(path[0].y - 12, 6);

      const end = await stylesAt(1);
      expect(end.plane.opacity).toBe(0);
      expect(end.num(end.plane, "translateX")).toBeCloseTo(path[3].x - 12, 6);
      expect(end.num(end.plane, "translateY")).toBeCloseTo(path[3].y - 12, 6);
    });

    it("is fully opaque mid-flight and has shrunk to a speck by the end", async () => {
      const mid = await stylesAt(0.5);
      expect(mid.plane.opacity).toBe(1);
      expect(mid.num(mid.plane, "scale")).toBeLessThan(1.15);
      expect(mid.num(mid.plane, "scale")).toBeGreaterThan(0.06);
      const end = await stylesAt(1);
      expect(end.num(end.plane, "scale")).toBeCloseTo(0.06, 6);
    });

    it("keeps scale monotonically decreasing after the take-off peak", async () => {
      const scales: number[] = [];
      for (const p of [0.06, 0.3, 0.6, 0.88, 1]) {
        const r = await stylesAt(p);
        scales.push(r.num(r.plane, "scale"));
      }
      for (let i = 1; i < scales.length; i++) expect(scales[i]).toBeLessThanOrEqual(scales[i - 1]);
      expect(scales[0]).toBeCloseTo(1.15, 6);
    });

    it("produces a finite rotation in radians with the +45 degree glyph offset", async () => {
      const r = await stylesAt(0);
      const rotate = String(r.plane.transform.find((t) => "rotate" in t)!.rotate);
      expect(rotate).toMatch(/rad$/);
      const expected = Math.atan2(path[1].y - path[0].y, path[1].x - path[0].x) + Math.PI / 4;
      expect(parseFloat(rotate)).toBeCloseTo(expected, 6);
    });

    it("ping ring flashes at take-off and is gone for the rest of the cycle", async () => {
      expect((await stylesAt(0)).ping.opacity).toBe(0);
      expect((await stylesAt(0.03)).ping.opacity).toBeCloseTo(0.9, 6);
      expect((await stylesAt(0.2)).ping.opacity).toBeCloseTo(0, 6);
      expect((await stylesAt(0.9)).ping.opacity).toBe(0);
      const grown = await stylesAt(0.5);
      expect(grown.num(grown.ping, "scale")).toBeCloseTo(2.2, 6);
      const born = await stylesAt(0);
      expect(born.num(born.ping, "scale")).toBeCloseTo(0.5, 6);
    });
  });
});
