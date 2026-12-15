import React from "react";
import { StyleSheet } from "react-native";
import { act } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  withRepeat,
  withSpring,
} from "react-native-reanimated";
import { NavigationContext } from "@react-navigation/native";
import { StreakCard } from "../StreakCard";
import { setHapticsEnabledFlag } from "../../../../utils/haptics";
import { motion } from "../../../../theme/tokens";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";
import { over, parse, ratio } from "../../../../tests/contrast";
import "../../../../i18n";

const reduced = useReducedMotion as jest.Mock;
const week = [false, true, true, false, false, false, false];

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

const card = (props: Partial<React.ComponentProps<typeof StreakCard>> = {}, nav?: unknown) => (
  <NavigationContext.Provider value={(nav ?? makeNavigation(true).navigation) as never}>
    <StreakCard streak={3} week={week} milestone={{ target: 7, progress: 3 / 7 }} {...props} />
  </NavigationContext.Provider>
);

describe.each(MODES)("StreakCard (%s)", (mode) => {
  beforeEach(() => {
    jest.clearAllMocks();
    reduced.mockReturnValue(false);
    setHapticsEnabledFlag(true);
  });

  it("shows the streak, the next milestone and a summary label", async () => {
    const { findByText, findByLabelText } = await renderWithTheme(card(), mode);
    expect(await findByText("3 day streak")).toBeTruthy();
    expect(await findByText("Next milestone: 7 days (4 to go)")).toBeTruthy();
    expect(
      await findByLabelText(
        "3 day streak. Next milestone: 7 days (4 to go). 2 of 7 days active this week",
      ),
    ).toBeTruthy();
  });

  it("labels the empty state for a streak of 0 and never goes below 0 to go", async () => {
    const { findByLabelText, findByText } = await renderWithTheme(
      card({ streak: 0, week: Array(7).fill(false), milestone: { target: 7, progress: 0 } }),
      mode,
    );
    expect(
      await findByLabelText(
        "0 day streak. Next milestone: 7 days (7 to go). 0 of 7 days active this week",
      ),
    ).toBeTruthy();
    expect(await findByText("0 day streak")).toBeTruthy();
  });

  it("labels the top state at 365 days without a next target", async () => {
    const { findByLabelText } = await renderWithTheme(
      card({ streak: 365, milestone: { target: null, progress: 1 } }),
      mode,
    );
    expect(
      await findByLabelText("365 day streak. Top milestone reached. 2 of 7 days active this week"),
    ).toBeTruthy();
  });

  it("clamps the remaining days at 0 when the streak is ahead of a stale target", async () => {
    const { findByText } = await renderWithTheme(
      card({ streak: 9, milestone: { target: 7, progress: 1 } }),
      mode,
    );
    expect(await findByText("Next milestone: 7 days (0 to go)")).toBeTruthy();
  });

  it("exposes the progress ring with its own accessibility label", async () => {
    const { findByLabelText } = await renderWithTheme(card(), mode);
    expect(await findByLabelText("Progress to the next streak milestone")).toBeTruthy();
  });

  it("is a plain, non-interactive summary (no button role)", async () => {
    const { findByTestId } = await renderWithTheme(card(), mode);
    expect((await findByTestId("streak-card")).props.accessibilityRole).toBeUndefined();
  });

  it("fills one dot per active day, Monday first", async () => {
    const { findByTestId } = await renderWithTheme(card(), mode);
    const filled = async (i: number) =>
      ((await findByTestId(`streak-card-day-${i}`)).props.style as Array<object>).some(
        (s) => "backgroundColor" in s,
      );
    expect(await Promise.all([0, 1, 2, 3, 4, 5, 6].map(filled))).toEqual(week);
  });

  it("says so when the last milestone is reached", async () => {
    const { findByText } = await renderWithTheme(
      card({ streak: 400, milestone: { target: null, progress: 1 } }),
      mode,
    );
    expect(await findByText("Top milestone reached")).toBeTruthy();
  });

  it("flickers the flame in a loop while the streak is above 0 and the screen is focused", async () => {
    await renderWithTheme(card(), mode);
    expect(withRepeat).toHaveBeenCalledWith(expect.anything(), -1, true);
  });

  it("does not flicker when the streak is 0", async () => {
    await renderWithTheme(card({ streak: 0, milestone: { target: 7, progress: 0 } }), mode);
    expect(withRepeat).not.toHaveBeenCalled();
  });

  it("does not flicker on an unfocused screen and stops on blur", async () => {
    const { navigation, emit } = makeNavigation(false);
    await renderWithTheme(card({}, navigation), mode);
    expect(withRepeat).not.toHaveBeenCalled();
    emit("focus");
    expect(withRepeat).toHaveBeenCalledTimes(1);
    (cancelAnimation as jest.Mock).mockClear();
    emit("blur");
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("has no flame loop under reduced motion and keeps the content", async () => {
    reduced.mockReturnValue(true);
    const { findByText } = await renderWithTheme(card(), mode);
    expect(withRepeat).not.toHaveBeenCalled();
    expect(await findByText("3 day streak")).toBeTruthy();
  });

  it("flame style follows the wave (rotates and stretches)", async () => {
    await renderWithTheme(card(), mode);
    const styleFns = (useAnimatedStyle as jest.Mock).mock.calls.map((c) => c[0]);
    const flame = styleFns
      .map((fn) => fn())
      .find((s) => Array.isArray(s?.transform) && s.transform.some((t: object) => "rotate" in t));
    expect(flame).toBeDefined();
  });

  describe("celebration", () => {
    it("springs the flame, buzzes once and shows the label while celebrating", async () => {
      const { findByTestId } = await renderWithTheme(card({ streak: 7, celebrating: 7 }), mode);
      expect((await findByTestId("streak-card-celebration")).props.children).toBe(
        "7-day milestone reached!",
      );
      expect(withSpring).toHaveBeenCalledWith(1, motion.spring.pop);
      expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    });

    it("is silent when haptics are turned off", async () => {
      setHapticsEnabledFlag(false);
      await renderWithTheme(card({ streak: 7, celebrating: 7 }), mode);
      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });

    it("does nothing without a celebration", async () => {
      const { queryByTestId } = await renderWithTheme(card(), mode);
      expect(queryByTestId("streak-card-celebration")).toBeNull();
      expect(withSpring).not.toHaveBeenCalled();
      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });

    it("does not buzz or spring when celebrating is null even at a milestone streak", async () => {
      await renderWithTheme(
        card({ streak: 7, celebrating: null, milestone: { target: 30, progress: 0 } }),
        mode,
      );
      expect(withSpring).not.toHaveBeenCalled();
      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });

    it("does not celebrate under reduced motion", async () => {
      reduced.mockReturnValue(true);
      const { queryByTestId } = await renderWithTheme(card({ streak: 7, celebrating: 7 }), mode);
      expect(queryByTestId("streak-card-celebration")).toBeNull();
      expect(withSpring).not.toHaveBeenCalled();
      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });
  });
});

describe.each(MODES)("StreakCard milestone text contrast (%s)", (mode) => {
  it("keeps 4.5:1 on the glass card over the backdrop", async () => {
    reduced.mockReturnValue(false);
    const theme = themeFor(mode);
    const { findByTestId } = await renderWithTheme(
      <StreakCard streak={7} week={week} milestone={{ target: 30, progress: 0 }} celebrating={7} />,
      mode,
    );
    const text = await findByTestId("streak-card-celebration");
    const color = parse(StyleSheet.flatten(text.props.style).color as string);

    const background = parse(theme.colors.background);
    const { a, b, c } = theme.backdrop;
    for (const backdrop of [theme.colors.background, a, b, c]) {
      const card = over(parse(theme.colors.surfaceGlass), over(parse(backdrop), background));
      expect(ratio(over(color, card), card)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
