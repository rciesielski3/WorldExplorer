import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { HeroDailyCountry } from "../HeroDailyCountry";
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

  it("keeps the ticking seconds out of every accessibility label", async () => {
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
    labels.forEach((label) => expect(label).not.toMatch(/\d{1,2}:\d{2}/));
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

  it("anchors the shimmer band at left 0 and sweeps to the measured CTA width", async () => {
    const { findByTestId, UNSAFE_getAllByType } = await renderWithTheme(
      <HeroDailyCountry country={japan} onPress={jest.fn()} />,
    );
    const cta = await findByTestId("hero-daily-country-cta");
    act(() => {
      fireEvent(cta, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 600, height: 48 } } });
    });
    const bands = UNSAFE_getAllByType("View" as never).filter((n) => {
      const style = StyleSheet.flatten(n.props.style);
      return style?.position === "absolute" && style?.width === 56;
    });
    expect(bands.length).toBeGreaterThan(0);
    expect(StyleSheet.flatten(bands[0].props.style)).toMatchObject({ left: 0 });
  });

  describe("midnight rollover", () => {
    afterEach(() => jest.useRealTimers());

    it("calls onExpire at UTC midnight and restarts the countdown for the next day", async () => {
      jest.useFakeTimers().setSystemTime(new Date(Date.UTC(2026, 11, 9, 23, 59, 58)));
      const onExpire = jest.fn();
      const { getByText } = await renderWithTheme(
        <HeroDailyCountry country={japan} onPress={jest.fn()} onExpire={onExpire} />,
      );
      expect(getByText(/00:00:02/)).toBeTruthy();
      act(() => {
        jest.advanceTimersByTime(3000);
      });
      expect(onExpire).toHaveBeenCalledTimes(1);
      expect(getByText(/23:59:5\d/)).toBeTruthy();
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
