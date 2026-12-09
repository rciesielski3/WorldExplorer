import React from "react";
import { Text } from "react-native";
import { act } from "@testing-library/react-native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { NavigationContext } from "@react-navigation/native";
import { AnswerMotion } from "../AnswerMotion";
import { motion } from "../../../../theme/tokens";
import { renderWithTheme } from "./renderWithTheme";

type Kind = React.ComponentProps<typeof AnswerMotion>["kind"];

const renderMotion = (kind: Kind, navigation?: unknown) =>
  renderWithTheme(
    <NavigationContext.Provider value={(navigation ?? undefined) as never}>
      <AnswerMotion kind={kind}>
        <Text>option</Text>
      </AnswerMotion>
    </NavigationContext.Provider>,
  );

type Transform = { transform?: Array<Record<string, number>> };

describe("AnswerMotion", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it("renders its child untouched when there is no feedback", async () => {
    const screen = await renderMotion(null);
    expect(screen.getByText("option")).toBeTruthy();
    expect(withTiming).not.toHaveBeenCalled();
  });

  it("plays one shake sweep over the shake duration for a wrong answer", async () => {
    await renderMotion("shake");
    expect(withTiming).toHaveBeenCalledTimes(1);
    expect(withTiming).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 240 }));
    expect(motion.shake.duration).toBeLessThanOrEqual(250);
  });

  it("plays a micro pulse for a correct answer", async () => {
    await renderMotion("pulse");
    expect(withTiming).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: motion.duration.micro }),
    );
  });

  it("sweeps sideways through the shake offsets and ends at rest", async () => {
    await renderMotion("shake");
    const calls = (useAnimatedStyle as jest.Mock).mock.calls;
    const factory = calls[calls.length - 1][0] as () => Transform;
    const shared = (useSharedValue as jest.Mock).mock.results.pop()?.value as { value: number };
    const sample = (at: number) => {
      shared.value = at;
      return factory().transform?.[0].translateX;
    };
    expect(sample(0)).toBe(0);
    expect(sample(0.2)).toBe(-7);
    expect(sample(0.4)).toBe(6);
    expect(sample(1)).toBe(0);
  });

  it("scales up to the pulse peak and back for a pulse", async () => {
    await renderMotion("pulse");
    const calls = (useAnimatedStyle as jest.Mock).mock.calls;
    const factory = calls[calls.length - 1][0] as () => Transform;
    const shared = (useSharedValue as jest.Mock).mock.results.pop()?.value as { value: number };
    const sample = (at: number) => {
      shared.value = at;
      return factory().transform?.[0].scale;
    };
    expect(sample(0)).toBe(1);
    expect(sample(0.5)).toBe(motion.pulse.peak);
    expect(sample(1)).toBe(1);
  });

  it("does not shake or pulse under reduced motion", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderMotion("shake");
    expect(withTiming).not.toHaveBeenCalled();
    expect(screen.getByText("option")).toBeTruthy();
  });

  it("cancels the animation on unmount", async () => {
    const screen = await renderMotion("shake");
    (cancelAnimation as jest.Mock).mockClear();
    screen.unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("cancels a running shake when the screen is blurred", async () => {
    const handlers: Record<string, Array<() => void>> = { focus: [], blur: [] };
    const navigation = {
      isFocused: () => true,
      addListener: (event: string, h: () => void) => {
        handlers[event].push(h);
        return () => undefined;
      },
    };
    await renderMotion("shake", navigation);
    (cancelAnimation as jest.Mock).mockClear();
    act(() => handlers.blur.forEach((h) => h()));
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("drops a shake in progress on blur: back to rest, not frozen mid-sweep", async () => {
    const handlers: Record<string, Array<() => void>> = { focus: [], blur: [] };
    const navigation = {
      isFocused: () => true,
      addListener: (event: string, h: () => void) => {
        handlers[event].push(h);
        return () => undefined;
      },
    };
    await renderMotion("shake", navigation);
    const latest = () =>
      (useSharedValue as jest.Mock).mock.results.at(-1)?.value as { value: number };
    // The mock makes a new object per render, so the instance is read at each step.
    expect(latest().value).toBe(1);
    act(() => handlers.blur.forEach((h) => h()));
    expect(latest().value).toBe(0);
  });
});
