import React from "react";
import { render } from "@testing-library/react-native";
import { ActivityIndicator, Animated } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SplashScreen } from "../SplashScreen";

const reduced = useReducedMotion as jest.Mock;
const stop = jest.fn();
const start = jest.fn();
let loopSpy: jest.SpyInstance;

describe("SplashScreen", () => {
  beforeEach(() => {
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

  it("starts one looping animation when motion is allowed and cancels it on unmount", () => {
    reduced.mockReturnValue(false);
    const { unmount, getByText } = render(<SplashScreen />);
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

  it("owns no timers, so nothing can outlive the unmount or extend the load", () => {
    reduced.mockReturnValue(false);
    const { unmount } = render(<SplashScreen />);
    expect(jest.getTimerCount()).toBe(0);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("exposes a loading label and the brand name to screen readers", () => {
    const { getByLabelText } = render(<SplashScreen />);
    expect(getByLabelText(/WorldExplorer/)).toBeTruthy();
  });
});
