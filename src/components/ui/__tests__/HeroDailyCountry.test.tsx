import React from "react";
import { AppState, StyleSheet } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
} from "react-native-reanimated";
import { commonTokens } from "../../../../theme/tokens";
import { LinearGradient } from "expo-linear-gradient";
import { PreferencesProvider } from "../../../../context/PreferencesContext";
import { HeroDailyCountry } from "../HeroDailyCountry";
import { FlightPath } from "../FlightPath";
import { getCountryByCode } from "../../../../utils/countries";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";
import { over, parse, ratio } from "../../../../tests/contrast";
import "../../../../i18n";

const japan = getCountryByCode("JP")!;

describe("HeroDailyCountry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it("shows the country name, capital and region from the data", async () => {
    const { findByText, getByText } = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={jest.fn()} />,
    );
    expect(await findByText("Japan")).toBeTruthy();
    expect(getByText(new RegExp(japan.capital))).toBeTruthy();
    expect(getByText(new RegExp(japan.region))).toBeTruthy();
  });

  it("calls onPress when the call to action is pressed", async () => {
    const onPress = jest.fn();
    const { findByRole } = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={onPress} />,
    );
    fireEvent.press(await findByRole("button", { name: /View country/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("puts no ticking seconds in the accessibility labels", async () => {
    const { findByTestId, toJSON } = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={jest.fn()} />,
    );
    await findByTestId("hero-daily-country");
    const labels: string[] = [];
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const n = node as { props?: Record<string, unknown>; children?: unknown[] };
      const label = n.props?.accessibilityLabel;
      if (typeof label === "string") labels.push(label);
      n.children?.forEach(walk);
    };
    const tree = toJSON();
    (Array.isArray(tree) ? tree : [tree]).forEach(walk);
    expect(labels.length).toBeGreaterThan(0);
    labels.forEach((label) => expect(label).not.toMatch(/\d{1,2}:\d{2}:\d{2}/));
  });

  it("renders the flight path and ping ring when motion is allowed", async () => {
    const { findByTestId } = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={jest.fn()} />,
    );
    const hero = await findByTestId("hero-daily-country");
    act(() => {
      fireEvent(hero, "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
      });
    });
    expect(await findByTestId("flight-path", { includeHiddenElements: true })).toBeTruthy();
    expect(await findByTestId("flight-ping", { includeHiddenElements: true })).toBeTruthy();
  });

  it("flies a route one third of the arc to (28, 70), from the same origin", async () => {
    const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
    act(() => {
      fireEvent(view.getByTestId("hero-daily-country"), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
      });
    });
    const { path, origin } = view.UNSAFE_getByType(FlightPath).props;
    // Full arc at width 320: (256,100) (300,24) (160,-10) (28,70).
    expect(origin).toEqual({ x: 256, y: 100 });
    expect(path[0]).toEqual(origin);
    const expected = [
      [256 + 44 / 3, 100 - 76 / 3],
      [256 - 96 / 3, 100 - 110 / 3],
      [180, 90],
    ];
    expected.forEach(([x, y], index) => {
      expect(path[index + 1].x).toBeCloseTo(x);
      expect(path[index + 1].y).toBeCloseTo(y);
    });
  });

  it("renders no FlightPath (plane or ping ring) under reduced motion, content still usable", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const onPress = jest.fn();
    const { findByTestId, queryByTestId, findByRole } = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={onPress} />,
    );
    const hero = await findByTestId("hero-daily-country");
    act(() => {
      fireEvent(hero, "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
      });
    });
    expect(queryByTestId("flight-path", { includeHiddenElements: true })).toBeNull();
    expect(queryByTestId("flight-ping", { includeHiddenElements: true })).toBeNull();
    fireEvent.press(await findByRole("button", { name: /View country/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not limit the country name to a number of lines (no truncation at large font scale)", async () => {
    const long = {
      ...japan,
      translations: { ...japan.translations, en: { name: "Democratic Republic of the Congo" } },
    };
    const { findByText } = await renderWithTheme(
      <HeroDailyCountry country={long as typeof japan} onPress={jest.fn()} />,
    );
    const name = await findByText("Democratic Republic of the Congo");
    expect(name.props.numberOfLines).toBeUndefined();
  });

  it.each(MODES)(
    "is set off from the backdrop by a light border and a shadow (%s)",
    async (mode) => {
      const theme = themeFor(mode);
      const { findByTestId } = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} />,
        mode,
      );
      const style = StyleSheet.flatten((await findByTestId("hero-daily-country")).props.style);
      expect(style.borderWidth).toBe(1);
      expect(style.borderColor).toBe(theme.hero.border);
      expect(style.elevation).toBe(theme.shadows.lg.elevation);
      // Android draws elevation only for a view with a background.
      expect(style.backgroundColor).toBe(theme.hero.via);
    },
  );

  describe("CTA shimmer", () => {
    type Style = { transform: Array<Record<string, number | string>> };

    const layoutCta = (cta: Parameters<typeof fireEvent>[0], width: number) =>
      act(() => {
        fireEvent(cta, "layout", { nativeEvent: { layout: { x: 0, y: 0, width, height: 48 } } });
      });

    const shimmerBand = (root: { UNSAFE_getAllByType: (t: never) => any[] }) =>
      root.UNSAFE_getAllByType("View" as never).filter((n) => {
        const style = StyleSheet.flatten(n.props.style);
        return style?.position === "absolute" && style?.width === 56;
      });

    // Runs the latest worklets with the CTA shimmer's progress set to `p`.
    // Shimmer worklets are the ones returning translateX + skewX.
    const shimmerTranslateAt = (p: number) => {
      for (const r of (useSharedValue as jest.Mock).mock.results) r.value.value = p;
      const calls = (useAnimatedStyle as jest.Mock).mock.calls;
      const out = calls
        .map(([fn]) => fn() as Style)
        .filter((st) => st.transform?.some((t) => "skewX" in t));
      const last = out[out.length - 1];
      return last.transform.find((t) => "translateX" in t)!.translateX as number;
    };

    it("is anchored at left 0 and is not rendered before the CTA is measured", async () => {
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      expect(shimmerBand(view)).toHaveLength(0);
      layoutCta(await view.findByTestId("hero-daily-country-cta"), 600);
      const bands = shimmerBand(view);
      expect(bands.length).toBeGreaterThan(0);
      expect(StyleSheet.flatten(bands[0].props.style)).toMatchObject({ left: 0 });
    });

    it("sweeps from before the left edge to past the measured CTA width, then rests there", async () => {
      jest.clearAllMocks();
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      layoutCta(await view.findByTestId("hero-daily-country-cta"), 600);
      expect(shimmerTranslateAt(0)).toBe(-84); // -1.5 band widths: fully off the left edge
      expect(shimmerTranslateAt(0.25)).toBe(656); // measured width 600 + one band width
      expect(shimmerTranslateAt(1)).toBe(656); // rests off to the right for the other 75 %
      expect(shimmerTranslateAt(0.125)).toBeCloseTo((-84 + 656) / 2, 6);
    });

    it("follows the measured width when the CTA is re-measured", async () => {
      jest.clearAllMocks();
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      const cta = await view.findByTestId("hero-daily-country-cta");
      layoutCta(cta, 600);
      layoutCta(cta, 300);
      expect(shimmerTranslateAt(0.25)).toBe(356);
    });

    it("is not rendered under reduced motion even when measured", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      layoutCta(await view.findByTestId("hero-daily-country-cta"), 600);
      expect(shimmerBand(view)).toHaveLength(0);
    });
  });

  describe("local time and midnight rollover", () => {
    afterEach(() => jest.useRealTimers());

    const advance = (ms: number) =>
      act(() => {
        jest.advanceTimersByTime(ms);
      });

    it("shows the current time in the capital and updates it on the minute", async () => {
      jest.useFakeTimers().setSystemTime(new Date(Date.UTC(2026, 11, 9, 12, 0, 40)));
      const { getByText, queryByText } = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} />,
      );
      expect(getByText(/Local time 9:00\sPM/)).toBeTruthy();
      advance(19_000);
      expect(getByText(/Local time 9:00\sPM/)).toBeTruthy();
      advance(1_000);
      expect(getByText(/Local time 9:01\sPM/)).toBeTruthy();
      advance(60_000);
      expect(getByText(/Local time 9:02\sPM/)).toBeTruthy();
      expect(queryByText(/New country in/)).toBeNull();
    });

    it("calls onExpire once at UTC midnight", async () => {
      jest.useFakeTimers().setSystemTime(new Date(Date.UTC(2026, 11, 9, 23, 59, 30)));
      const onExpire = jest.fn();
      await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} onExpire={onExpire} />,
      );
      advance(29_000);
      expect(onExpire).not.toHaveBeenCalled();
      advance(1_000);
      expect(onExpire).toHaveBeenCalledTimes(1);
      advance(120_000);
      expect(onExpire).toHaveBeenCalledTimes(1);
    });

    it("catches up when the app returns after midnight", async () => {
      const listeners: Array<(state: string) => void> = [];
      const spy = jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
        listeners.push(handler as (state: string) => void);
        return { remove: jest.fn() } as never;
      });
      const change = (state: string) => listeners.forEach((listener) => listener(state));
      jest.useFakeTimers().setSystemTime(new Date(Date.UTC(2026, 11, 9, 23, 0, 0)));
      const onExpire = jest.fn();
      await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} onExpire={onExpire} />,
      );
      act(() => change("background"));
      jest.setSystemTime(new Date(Date.UTC(2026, 11, 10, 7, 0, 0)));
      advance(120_000);
      expect(onExpire).not.toHaveBeenCalled();
      act(() => change("active"));
      expect(onExpire).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });
  });

  describe("reduced motion", () => {
    it("starts no looping animation at all (globe, flight, shimmer) when the OS setting is on", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      const heroNode = await view.findByTestId("hero-daily-country");
      act(() => {
        fireEvent(heroNode, "layout", {
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
        });
      });
      expect(withRepeat).not.toHaveBeenCalled();
      expect(view.queryByTestId("flight-path", { includeHiddenElements: true })).toBeNull();
      expect(view.queryByTestId("flight-ping", { includeHiddenElements: true })).toBeNull();
      expect(view.queryByTestId("flight-plane", { includeHiddenElements: true })).toBeNull();
    });

    it("renders no FlightPath, ping or loops when only the in-app preference is on", async () => {
      await AsyncStorage.setItem("pref_reduce_motion", "true");
      const view = await renderWithTheme(
        <PreferencesProvider>
          <HeroDailyCountry country={japan} onPress={jest.fn()} />
        </PreferencesProvider>,
      );
      await view.findByTestId("hero-daily-country");
      act(() => {
        fireEvent(view.getByTestId("hero-daily-country"), "layout", {
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
        });
        fireEvent(view.getByTestId("hero-daily-country-cta"), "layout", {
          nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 48 } },
        });
      });
      expect(view.queryByTestId("flight-path", { includeHiddenElements: true })).toBeNull();
      expect(view.queryByTestId("flight-ping", { includeHiddenElements: true })).toBeNull();
      expect(withRepeat).not.toHaveBeenCalled();
      await AsyncStorage.removeItem("pref_reduce_motion");
    });

    it("starts the loops when motion is allowed (control for the reduced-motion cases)", async () => {
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      act(() => {
        fireEvent(view.getByTestId("hero-daily-country"), "layout", {
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
        });
      });
      expect(withRepeat).toHaveBeenCalled();
      expect(view.getByTestId("flight-path", { includeHiddenElements: true })).toBeTruthy();
    });

    it("starts no loop and mounts no FlightPath while paused by another climax", async () => {
      const view = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} paused />,
      );
      act(() => {
        fireEvent(view.getByTestId("hero-daily-country"), "layout", {
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
        });
      });
      expect(withRepeat).not.toHaveBeenCalled();
      expect(view.queryByTestId("flight-path", { includeHiddenElements: true })).toBeNull();
    });

    it("mounts no FlightPath until the hero has been measured (zero width)", async () => {
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      expect(view.queryByTestId("flight-path", { includeHiddenElements: true })).toBeNull();
    });
  });

  describe("loop lifecycle", () => {
    afterEach(() => jest.useRealTimers());

    it("cancels the animations and leaves no timer behind on unmount", async () => {
      jest.useFakeTimers().setSystemTime(new Date(Date.UTC(2026, 11, 9, 12, 0, 0)));
      const view = await renderWithTheme(<HeroDailyCountry country={japan} onPress={jest.fn()} />);
      const running = jest.getTimerCount();
      expect(running).toBeGreaterThan(0); // the minute tick
      (cancelAnimation as jest.Mock).mockClear();
      view.unmount();
      expect(jest.getTimerCount()).toBe(running - 1);
      expect(cancelAnimation).toHaveBeenCalled();
    });
  });

  describe("content edge cases", () => {
    it("shows the raw region when it has no translation key", async () => {
      const odd = { ...japan, region: "Antarctica" };
      const { findByText } = await renderWithTheme(
        <HeroDailyCountry country={odd} onPress={jest.fn()} />,
      );
      expect(await findByText(new RegExp(`${japan.capital} . Antarctica`))).toBeTruthy();
    });

    it("never prints the string 'undefined' when region is missing", async () => {
      const odd = { ...japan, region: undefined } as unknown as typeof japan;
      const { findByTestId, toJSON } = await renderWithTheme(
        <HeroDailyCountry country={odd} onPress={jest.fn()} />,
      );
      await findByTestId("hero-daily-country");
      expect(JSON.stringify(toJSON())).not.toMatch(/undefined/);
    });

    it("does not crash and keeps the CTA label usable when the capital is missing", async () => {
      const odd = { ...japan, capital: "" };
      const onPress = jest.fn();
      const { findByRole } = await renderWithTheme(
        <HeroDailyCountry country={odd} onPress={onPress} />,
      );
      fireEvent.press(await findByRole("button", { name: /View country/ }));
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it("renders a very long name and capital in full (no truncation props)", async () => {
      const longName = "The Federal Democratic Republic of Saint Vincent and the Grenadines";
      const longCapital = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch";
      const long = {
        ...japan,
        capital: longCapital,
        translations: { ...japan.translations, en: { name: longName } },
      } as typeof japan;
      const { findByText, getByText } = await renderWithTheme(
        <HeroDailyCountry country={long} onPress={jest.fn()} />,
      );
      expect((await findByText(longName)).props.numberOfLines).toBeUndefined();
      expect(getByText(new RegExp(longCapital)).props.numberOfLines).toBeUndefined();
    });

    it("falls back to the country code when the name translation is missing", async () => {
      const nameless = { ...japan, translations: {} } as unknown as typeof japan;
      const { findByText } = await renderWithTheme(
        <HeroDailyCountry country={nameless} onPress={jest.fn()} />,
      );
      expect(await findByText(japan.code)).toBeTruthy();
    });

    it("labels the call to action with name, subtitle and action, without the clock", async () => {
      const { findByRole } = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} />,
      );
      const cta = await findByRole("button", { name: /View country/ });
      expect(cta.props.accessibilityLabel).toBe(
        `Japan. Today: ${japan.capital} and more quick facts.. View country`,
      );
    });

    it("keeps the call to action at least 48dp tall (touch target)", async () => {
      const { findByTestId } = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} />,
      );
      const cta = await findByTestId("hero-daily-country-cta");
      expect(StyleSheet.flatten(cta.props.style).minHeight).toBeGreaterThanOrEqual(48);
    });
  });

  // A fixed lineHeight stops matching the glyphs under Android's non-linear font
  // scaling and cuts descenders, so the name uses the font's own line metrics.
  it("lets a long country name set its own line height", async () => {
    const view = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={jest.fn()} />,
      "light",
    );
    const style = StyleSheet.flatten((await view.findByText("Japan")).props.style);
    expect(style.fontSize).toBe(commonTokens.typography.displayLg.fontSize);
    expect(style.lineHeight).toBeUndefined();
    expect(style.height).toBeUndefined();
  });

  describe.each(MODES)("theming (%s)", (mode) => {
    it("paints name and meta with the theme's onAccent and the gradient with its hero stops", async () => {
      const theme = themeFor(mode);
      const view = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} />,
        mode,
      );
      const name = await view.findByText("Japan");
      expect(StyleSheet.flatten(name.props.style).color).toBe(theme.colors.onAccent);
      const gradient = view.UNSAFE_getAllByType(LinearGradient);
      expect(gradient.length).toBeGreaterThan(0);
      expect(gradient[0].props.colors).toEqual([theme.hero.from, theme.hero.via, theme.hero.to]);
      const cta = view.getByTestId("hero-daily-country-cta");
      expect(StyleSheet.flatten(cta.props.style).backgroundColor).toBe(theme.colors.onAccent);
    });
  });

  describe.each(MODES)("contrast (%s)", (mode) => {
    const theme = themeFor(mode);
    const stops = [theme.hero.from, theme.hero.via, theme.hero.to];

    it("white text on every gradient stop under the scrim is at least 4.5:1", () => {
      for (const stop of stops) {
        const surface = over(parse(theme.hero.scrim), parse(stop));
        expect(ratio(parse(theme.colors.onAccent), surface)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("the call to action text on its fill is at least 4.5:1", () => {
      const fill = parse(theme.colors.onAccent);
      expect(ratio(parse(theme.hero.via), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });
});
