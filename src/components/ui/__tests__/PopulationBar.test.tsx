import React from "react";
import { StyleSheet } from "react-native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { MIN_FILL_PERCENT, POPULATION_FILL_MS, PopulationBar } from "../PopulationBar";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";
import "../../../../i18n";

const WORLD = 8_000_000_000;

describe("PopulationBar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it.each(MODES)("fills the card with the theme's tile gradient (%s)", async (mode) => {
    const { findByTestId } = await renderWithTheme(
      <PopulationBar population={80_000_000} worldPopulation={WORLD} />,
      mode,
    );
    expect((await findByTestId("population-bar-gradient")).props.colors).toEqual(
      themeFor(mode).tileGradient,
    );
  });

  it("shows the value and the share of the world population", async () => {
    const { findByText, getByText } = await renderWithTheme(
      <PopulationBar population={80_000_000} worldPopulation={WORLD} />,
    );
    expect(await findByText("80M")).toBeTruthy();
    expect(getByText("≈ 1 % of world population")).toBeTruthy();
  });

  it("uses two decimals below 1 % and one decimal from 1 %", async () => {
    const small = await renderWithTheme(
      <PopulationBar population={68_000_000} worldPopulation={WORLD} />,
    );
    expect(await small.findByText("≈ 0.85 % of world population")).toBeTruthy();
    small.unmount();
    const big = await renderWithTheme(
      <PopulationBar population={1_400_000_000} worldPopulation={WORLD} />,
    );
    expect(await big.findByText("≈ 17.5 % of world population")).toBeTruthy();
  });

  it("says 'less than' instead of a misleading 0 for tiny populations", async () => {
    const { findByText, queryByText } = await renderWithTheme(
      <PopulationBar population={500} worldPopulation={WORLD} />,
    );
    expect(await findByText("Less than 0.01 % of world population")).toBeTruthy();
    expect(queryByText(/≈ 0 %/)).toBeNull();
  });

  it.each([0, -5, NaN, Infinity])("renders nothing for population %s", async (population) => {
    const { queryByTestId } = await renderWithTheme(
      <PopulationBar population={population} worldPopulation={WORLD} />,
    );
    expect(queryByTestId("population-bar")).toBeNull();
  });

  it("renders nothing when the world population is not usable", async () => {
    const { queryByTestId } = await renderWithTheme(
      <PopulationBar population={1000} worldPopulation={0} />,
    );
    expect(queryByTestId("population-bar")).toBeNull();
  });

  it("is one accessible element carrying value and share", async () => {
    const { findByTestId } = await renderWithTheme(
      <PopulationBar population={80_000_000} worldPopulation={WORLD} />,
    );
    expect((await findByTestId("population-bar")).props.accessibilityLabel).toBe(
      "Population: 80M. ≈ 1 % of world population",
    );
  });

  describe("fill animation", () => {
    it("fills once to the share over 1.2 s, starting from empty", async () => {
      await renderWithTheme(<PopulationBar population={800_000_000} worldPopulation={WORLD} />);
      expect(withTiming).toHaveBeenCalledWith(10, expect.objectContaining({ duration: 1200 }));
      expect(POPULATION_FILL_MS).toBe(1200);
      expect((useSharedValue as jest.Mock).mock.calls.some(([initial]) => initial === 0)).toBe(
        true,
      );
    });

    describe("with a stable shared value (as the real hook returns)", () => {
      const original = (useSharedValue as jest.Mock).getMockImplementation();
      beforeEach(() => {
        (useSharedValue as jest.Mock).mockImplementation(
          (initial: number) => React.useRef({ value: initial }).current,
        );
      });
      afterEach(() => (useSharedValue as jest.Mock).mockImplementation(original));
      const fills = () =>
        (withTiming as jest.Mock).mock.calls.filter(([, cfg]) => cfg?.duration === 1200);

      it("does not replay the fill on re-renders of the same mount", async () => {
        const ui = <PopulationBar population={800_000_000} worldPopulation={WORLD} />;
        const { rerenderUi } = await renderWithTheme(ui);
        rerenderUi(<PopulationBar population={800_000_000} worldPopulation={WORLD} />);
        expect(fills()).toHaveLength(1);
      });

      it("plays once from 0 when it first rendered reduced (preferences loading) and motion is then allowed", async () => {
        (useReducedMotion as jest.Mock).mockReturnValue(true);
        const ui = <PopulationBar population={800_000_000} worldPopulation={WORLD} />;
        const { rerenderUi, findByTestId } = await renderWithTheme(ui);
        const sv = (useSharedValue as jest.Mock).mock.results[0].value as { value: number };
        expect(sv.value).toBe(10);
        expect(fills()).toHaveLength(0);

        (useReducedMotion as jest.Mock).mockReturnValue(false);
        const starts: number[] = [];
        (withTiming as jest.Mock).mockImplementationOnce((to: number) => {
          starts.push(sv.value);
          return to;
        });
        rerenderUi(<PopulationBar population={800_000_000} worldPopulation={WORLD} />);
        expect(await findByTestId("population-bar-fill")).toBeTruthy();
        expect(starts).toEqual([0]);
        expect(fills()).toHaveLength(1);

        rerenderUi(<PopulationBar population={800_000_000} worldPopulation={WORLD} />);
        expect(fills()).toHaveLength(1);
      });
    });

    it("never loops", async () => {
      const reanimated = jest.requireMock("react-native-reanimated");
      await renderWithTheme(<PopulationBar population={800_000_000} worldPopulation={WORLD} />);
      expect(reanimated.withRepeat).not.toHaveBeenCalled();
    });

    it("keeps a minimum visible fill for tiny shares", async () => {
      await renderWithTheme(<PopulationBar population={1000} worldPopulation={WORLD} />);
      expect(withTiming).toHaveBeenCalledWith(MIN_FILL_PERCENT, expect.anything());
    });

    it("caps the fill at 100 %", async () => {
      await renderWithTheme(<PopulationBar population={WORLD * 2} worldPopulation={WORLD} />);
      expect(withTiming).toHaveBeenCalledWith(100, expect.anything());
    });

    it("maps the shared value to the bar width", async () => {
      await renderWithTheme(<PopulationBar population={800_000_000} worldPopulation={WORLD} />);
      const calls = (useAnimatedStyle as jest.Mock).mock.calls;
      const widths = calls.map(([fn]) => (fn() as { width?: string }).width);
      expect(widths).toContain("10%");
    });

    it("cancels the running fill on unmount", async () => {
      const { unmount } = await renderWithTheme(
        <PopulationBar population={800_000_000} worldPopulation={WORLD} />,
      );
      (cancelAnimation as jest.Mock).mockClear();
      unmount();
      expect(cancelAnimation).toHaveBeenCalled();
    });

    it("jumps straight to the final width under reduced motion, still fully visible", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const { findByTestId, findByText } = await renderWithTheme(
        <PopulationBar population={800_000_000} worldPopulation={WORLD} />,
      );
      expect(withTiming).not.toHaveBeenCalled();
      expect(await findByTestId("population-bar-fill")).toBeTruthy();
      expect(await findByText("≈ 10 % of world population")).toBeTruthy();
      expect((useSharedValue as jest.Mock).mock.calls.some(([initial]) => initial === 10)).toBe(
        true,
      );
    });
  });

  it.each(MODES)("uses theme colors for track, fill and text in %s mode", async (mode) => {
    const theme = themeFor(mode);
    const { findByTestId, getByText } = await renderWithTheme(
      <PopulationBar population={80_000_000} worldPopulation={WORLD} />,
      mode,
    );
    expect(
      StyleSheet.flatten((await findByTestId("population-bar-track")).props.style).backgroundColor,
    ).toBe(theme.colors.surfaceVariant);
    expect(
      StyleSheet.flatten((await findByTestId("population-bar-fill")).props.style).backgroundColor,
    ).toBe(theme.colors.primaryFill);
    expect(StyleSheet.flatten(getByText("≈ 1 % of world population").props.style).color).toBe(
      theme.colors.textSubtle,
    );
  });

  it("lets its header wrap instead of clipping at large font scales", async () => {
    const { findByText } = await renderWithTheme(
      <PopulationBar population={80_000_000} worldPopulation={WORLD} />,
    );
    const value = await findByText("80M");
    expect(value.props.numberOfLines).toBeUndefined();
  });

  describe("boundaries", () => {
    const lastFill = () => {
      const calls = (withTiming as jest.Mock).mock.calls.filter(
        ([, cfg]) => cfg?.duration === POPULATION_FILL_MS,
      );
      expect(calls.length).toBeGreaterThan(0);
      return calls[calls.length - 1][0] as number;
    };

    it("shows 100 % and fills completely at the world population", async () => {
      const { findByText } = await renderWithTheme(
        <PopulationBar population={WORLD} worldPopulation={WORLD} />,
      );
      expect(await findByText("≈ 100 % of world population")).toBeTruthy();
      expect(lastFill()).toBe(100);
    });

    it("clamps a population just above the world to 100 % in label and fill", async () => {
      const { findByText, queryByText } = await renderWithTheme(
        <PopulationBar population={WORLD + 1} worldPopulation={WORLD} />,
      );
      expect(await findByText("≈ 100 % of world population")).toBeTruthy();
      expect(queryByText(/10[1-9]|1[1-9]\d/)).toBeNull();
      expect(lastFill()).toBe(100);
    });

    it("draws the minimum fill for a single person but still shows the value", async () => {
      const { findByText } = await renderWithTheme(
        <PopulationBar population={1} worldPopulation={WORLD} />,
      );
      expect(await findByText("Less than 0.01 % of world population")).toBeTruthy();
      expect(await findByText("1")).toBeTruthy();
      expect(lastFill()).toBe(MIN_FILL_PERCENT);
    });

    it("draws the real share once it exceeds the minimum fill", async () => {
      await renderWithTheme(<PopulationBar population={WORLD * 0.0201} worldPopulation={WORLD} />);
      expect(lastFill()).toBeCloseTo(2.01, 10);
    });

    it("keeps the minimum fill just below the 2 % threshold", async () => {
      await renderWithTheme(<PopulationBar population={WORLD * 0.0199} worldPopulation={WORLD} />);
      expect(lastFill()).toBe(MIN_FILL_PERCENT);
    });

    it("switches from 'less than' to a number just above 0.01 %", async () => {
      const below = await renderWithTheme(
        <PopulationBar population={WORLD * 0.00009} worldPopulation={WORLD} />,
      );
      expect(await below.findByText("Less than 0.01 % of world population")).toBeTruthy();
      below.unmount();
      const above = await renderWithTheme(
        <PopulationBar population={WORLD * 0.00011} worldPopulation={WORLD} />,
      );
      expect(await above.findByText("≈ 0.01 % of world population")).toBeTruthy();
    });
  });
});
