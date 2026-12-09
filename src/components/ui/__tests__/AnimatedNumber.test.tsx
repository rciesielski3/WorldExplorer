import React from "react";
import { act } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { AnimatedNumber } from "../AnimatedNumber";
import { MODES, renderWithTheme } from "./renderWithTheme";

const reduced = useReducedMotion as jest.Mock;

describe.each(MODES)("AnimatedNumber (%s)", (mode) => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
    reduced.mockReturnValue(false);
  });

  it("under reduced motion shows the formatted final value on the first render and never ticks", async () => {
    reduced.mockReturnValue(true);
    const format = jest.fn((n: number) => `${Math.round(n)}%`);
    const { findByText } = await renderWithTheme(
      <AnimatedNumber value={80} format={format} />,
      mode,
    );
    expect(await findByText("80%")).toBeTruthy();
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(await findByText("80%")).toBeTruthy();
    expect(format.mock.calls.every(([n]) => n === 80)).toBe(true);
  });

  it("counts up from 0 to the value and lands exactly on it", async () => {
    reduced.mockReturnValue(false);
    const { findByText, queryByText } = await renderWithTheme(
      <AnimatedNumber value={80} duration={400} />,
      mode,
    );
    expect(await findByText("0")).toBeTruthy();
    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(queryByText("80")).toBeNull();
    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(await findByText("80")).toBeTruthy();
  });

  it("animates from the previous value when value changes", async () => {
    reduced.mockReturnValue(false);
    const { findByText, queryByText, rerenderUi } = await renderWithTheme(
      <AnimatedNumber value={10} duration={200} />,
      mode,
    );
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(await findByText("10")).toBeTruthy();
    rerenderUi(<AnimatedNumber value={110} duration={200} />);
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(queryByText("10")).toBeNull();
    expect(queryByText("110")).toBeNull();
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(await findByText("110")).toBeTruthy();
  });

  it("stops its timer on unmount", async () => {
    reduced.mockReturnValue(false);
    const { unmount } = await renderWithTheme(<AnimatedNumber value={50} duration={1000} />, mode);
    const before = jest.getTimerCount();
    expect(before).toBeGreaterThan(0);
    unmount();
    expect(jest.getTimerCount()).toBeLessThan(before);
  });

  it("still counts up when its effect is cleaned up and re-run (StrictMode)", async () => {
    reduced.mockReturnValue(false);
    const { findByText } = await renderWithTheme(
      <React.StrictMode>
        <AnimatedNumber value={80} duration={400} />
      </React.StrictMode>,
      mode,
    );
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(await findByText("80")).toBeTruthy();
  });

  it.each([NaN, Infinity, -Infinity])("treats non-finite %p as 0", async (bad) => {
    reduced.mockReturnValue(true);
    const { findByText, queryByText } = await renderWithTheme(<AnimatedNumber value={bad} />, mode);
    expect(await findByText("0")).toBeTruthy();
    expect(queryByText("NaN")).toBeNull();
  });

  it("labels the text with the final formatted value, not intermediate ticks", async () => {
    reduced.mockReturnValue(false);
    const { findByText } = await renderWithTheme(
      <AnimatedNumber value={80} duration={400} format={(n) => `${Math.round(n)}%`} />,
      mode,
    );
    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect((await findByText(/%$/)).props.accessibilityLabel).toBe("80%");
  });
});
