import React from "react";
import { act, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActivityIndicator, Animated, StyleSheet, useColorScheme } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SplashScreen } from "../SplashScreen";
import { fixedColors } from "../../theme/tokens";

const reduced = useReducedMotion as jest.Mock;
const stop = jest.fn();
const start = jest.fn();
let loopSpy: jest.SpyInstance;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });

describe("SplashScreen", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.useFakeTimers();
    stop.mockClear();
    start.mockClear();
    loopSpy = jest
      .spyOn(Animated, "loop")
      .mockImplementation((() => ({ start, stop, reset: jest.fn() })) as never);
  });
  afterEach(() => {
    loopSpy.mockRestore();
    reduced.mockReturnValue(false);
    jest.useRealTimers();
  });

  it("starts one looping animation when motion is allowed and cancels it on unmount", async () => {
    reduced.mockReturnValue(false);
    const { unmount, getByText } = render(<SplashScreen />);
    await flush();
    expect(getByText("WorldExplorer")).toBeTruthy();
    expect(loopSpy).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(1);
    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("is static (no loop, no spinner) when motion is reduced", () => {
    reduced.mockReturnValue(true);
    const { getByText, queryByTestId, UNSAFE_queryByType } = render(<SplashScreen />);
    expect(getByText("WorldExplorer")).toBeTruthy();
    expect(loopSpy).not.toHaveBeenCalled();
    expect(queryByTestId("splash-pulse")).toBeNull();
    expect(UNSAFE_queryByType(ActivityIndicator)).toBeNull();
  });

  it("owns no timers, so nothing can outlive the unmount or extend the load", async () => {
    reduced.mockReturnValue(false);
    const { unmount } = render(<SplashScreen />);
    await flush();
    // Anything the storage mock itself schedules is settled; the splash adds none.
    jest.runOnlyPendingTimers();
    expect(jest.getTimerCount()).toBe(0);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("exposes a loading label and the brand name to screen readers", () => {
    const { getByLabelText } = render(<SplashScreen />);
    expect(getByLabelText(/WorldExplorer/)).toBeTruthy();
  });

  it("is static when only the in-app Reduce Motion preference is on (no provider)", async () => {
    reduced.mockReturnValue(false);
    await AsyncStorage.setItem("pref_reduce_motion", "true");
    const { queryByTestId } = render(<SplashScreen />);
    await flush();
    expect(loopSpy).not.toHaveBeenCalled();
    expect(queryByTestId("splash-pulse")).toBeNull();
  });

  it("stays static until the stored preference is known", async () => {
    reduced.mockReturnValue(false);
    const { queryByTestId } = render(<SplashScreen />);
    expect(loopSpy).not.toHaveBeenCalled();
    expect(queryByTestId("splash-pulse")).toBeNull();
    await flush();
    expect(queryByTestId("splash-pulse")).not.toBeNull();
  });

  it.each(["not-json", '"yes"', "1"])(
    "treats a corrupt stored value (%s) as the default",
    async (raw) => {
      reduced.mockReturnValue(false);
      await AsyncStorage.setItem("pref_reduce_motion", raw);
      const { queryByTestId } = render(<SplashScreen />);
      await flush();
      expect(queryByTestId("splash-pulse")).not.toBeNull();
    },
  );

  it("falls back to the default when storage throws", async () => {
    reduced.mockReturnValue(false);
    // No mockRestore: on the shared jest.fn it would drop the store-backed implementation.
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("boom"));
    const { queryByTestId } = render(<SplashScreen />);
    await flush();
    expect(queryByTestId("splash-pulse")).not.toBeNull();
  });

  it("pulses when the stored in-app preference is explicitly false", async () => {
    reduced.mockReturnValue(false);
    await AsyncStorage.setItem("pref_reduce_motion", "false");
    const { queryByTestId } = render(<SplashScreen />);
    await flush();
    expect(queryByTestId("splash-pulse")).not.toBeNull();
    expect(loopSpy).toHaveBeenCalledTimes(1);
  });

  it("stays static when the OS asks for reduced motion even if the stored value is false", async () => {
    reduced.mockReturnValue(true);
    await AsyncStorage.setItem("pref_reduce_motion", "false");
    const { queryByTestId } = render(<SplashScreen />);
    await flush();
    expect(queryByTestId("splash-pulse")).toBeNull();
    expect(loopSpy).not.toHaveBeenCalled();
  });

  it("does not start a loop when unmounted before the stored value resolves", async () => {
    reduced.mockReturnValue(false);
    const { unmount } = render(<SplashScreen />);
    unmount();
    await flush();
    expect(loopSpy).not.toHaveBeenCalled();
  });

  describe("theme", () => {
    const scheme = useColorScheme as jest.Mock;
    beforeEach(() => {
      reduced.mockReturnValue(true);
    });
    afterEach(() => scheme.mockReturnValue("light"));

    const settle = () =>
      act(async () => {
        for (let i = 0; i < 30; i++) await Promise.resolve();
      });

    const background = (view: ReturnType<typeof render>) =>
      StyleSheet.flatten(view.getByLabelText(/WorldExplorer/).props.style).backgroundColor;

    it("is dark when the stored choice is dark", async () => {
      scheme.mockReturnValue("light");
      await AsyncStorage.setItem("app_theme_preference", "dark");
      const view = render(<SplashScreen />);
      await settle();
      expect(background(view)).toBe(fixedColors.splashDark.background);
    });

    it("is light when the stored choice is light even if the OS is dark", async () => {
      scheme.mockReturnValue("dark");
      await AsyncStorage.setItem("app_theme_preference", "light");
      const view = render(<SplashScreen />);
      await settle();
      expect(background(view)).toBe(fixedColors.splash.background);
    });

    it("follows the OS scheme when there is no stored choice", async () => {
      scheme.mockReturnValue("dark");
      const view = render(<SplashScreen />);
      await settle();
      expect(background(view)).toBe(fixedColors.splashDark.background);
    });

    it("follows the OS scheme when storage throws", async () => {
      scheme.mockReturnValue("dark");
      jest
        .spyOn(AsyncStorage, "getItem")
        .mockRejectedValueOnce(new Error("boom"))
        .mockRejectedValueOnce(new Error("boom"));
      const view = render(<SplashScreen />);
      await settle();
      expect(background(view)).toBe(fixedColors.splashDark.background);
    });

    it("follows the OS scheme when the stored choice is system", async () => {
      await AsyncStorage.setItem("app_theme_preference", "system");
      scheme.mockReturnValue("dark");
      const dark = render(<SplashScreen />);
      await settle();
      expect(background(dark)).toBe(fixedColors.splashDark.background);
      dark.unmount();

      scheme.mockReturnValue("light");
      const light = render(<SplashScreen />);
      await settle();
      expect(background(light)).toBe(fixedColors.splash.background);
    });

    it("is light for an unknown stored value even if the OS is light", async () => {
      await AsyncStorage.setItem("app_theme_preference", "garbage");
      scheme.mockReturnValue("light");
      const view = render(<SplashScreen />);
      await settle();
      expect(background(view)).toBe(fixedColors.splash.background);
    });

    it("follows the OS scheme until the stored choice has been read", async () => {
      await AsyncStorage.setItem("app_theme_preference", "light");
      scheme.mockReturnValue("dark");
      const view = render(<SplashScreen />);
      expect(background(view)).toBe(fixedColors.splashDark.background);
      await settle();
      expect(background(view)).toBe(fixedColors.splash.background);
    });
  });
});
