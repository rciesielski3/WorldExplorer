import React from "react";
import { I18nManager, FlatList, ScrollView, StyleSheet, useWindowDimensions } from "react-native";
import type { TextStyle, ViewStyle } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import ExploreScreen from "../ExploreScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { commonTokens, motion, lightTheme, darkTheme } from "../../theme/tokens";
import { getStyles } from "../../styles";
import { over, parse, ratio } from "../../tests/contrast";
import { useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import * as countriesUtils from "../../utils/countries";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
// Side effect: initializes the shared i18next instance, matching App.tsx.
import "../../i18n";

jest.mock("../../src/components/AdBanner", () => "AdBanner");

// Counts SearchBar mounts to catch remounting (which drops keyboard focus).
const mockSearchBarMounted = jest.fn();
jest.mock("../../src/components/ui/SearchBar", () => {
  const ReactActual = jest.requireActual("react");
  const actual = jest.requireActual("../../src/components/ui/SearchBar");
  return {
    ScreenSearchBar: (props: object) => {
      ReactActual.useEffect(() => {
        mockSearchBarMounted();
      }, []);
      return ReactActual.createElement(actual.ScreenSearchBar, props);
    },
  };
});

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const CHIP_LABELS = ["All", "Europe", "Asia", "Americas", "Africa", "Oceania"];

const PORTRAIT_PHONE = { width: 411, height: 914, fontScale: 1 };
const LANDSCAPE_PHONE = { width: 914, height: 411, fontScale: 1 };

const setWindow = (size: { width: number; height: number; fontScale: number }) =>
  (useWindowDimensions as jest.Mock).mockReturnValue({ ...size, scale: 2 });

// Jest has no layout engine, so these tests lock in the style and structure
// contract that keeps Yoga from squashing the chips rather than measuring pixels.
const makeElement = () => (
  <WithSafeArea>
    <NavigationContainer>
      <ThemeProvider>
        <ExploreScreen
          navigation={{ navigate: jest.fn() } as never}
          route={{ key: "Explore", name: "Explore" } as never}
        />
      </ThemeProvider>
    </NavigationContainer>
  </WithSafeArea>
);

const renderExploreScreen = async () => {
  const utils = render(makeElement());
  await act(async () => {});
  return utils;
};

type Screen = Awaited<ReturnType<typeof renderExploreScreen>>;

const isInList = (screen: Screen, testID: string): boolean => {
  expect(screen.getByTestId(testID)).toBeTruthy();
  return screen.getByTestId("explore-list").findAllByProps({ testID }).length > 0;
};

beforeEach(() => {
  mockSearchBarMounted.mockClear();
  setWindow(PORTRAIT_PHONE);
});

describe("ExploreScreen region filter chips", () => {
  it("never lets the chip row grow, shrink or take a fixed height", async () => {
    const { getByTestId } = await renderExploreScreen();
    const style: ViewStyle = StyleSheet.flatten(getByTestId("region-filter-row").props.style);

    // A horizontal ScrollView defaults to flexShrink: 1 and clips its content
    expect(style.flexShrink).toBe(0);
    expect(style.flexGrow).toBe(0);
    expect(style.height).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
  });

  it.each(CHIP_LABELS)("gives the %s chip a 48dp target that can grow with text", async (label) => {
    const { getByLabelText } = await renderExploreScreen();
    const chip = getByLabelText(label);
    const style: ViewStyle & TextStyle = StyleSheet.flatten(chip.props.style);

    expect(style.minHeight).toBeGreaterThanOrEqual(commonTokens.touchTarget.minimum);
    expect(style.minWidth).toBeGreaterThanOrEqual(commonTokens.touchTarget.minimum);
    expect(style.height).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
    expect(style.paddingVertical).toBeGreaterThan(0);
  });

  it("lets a chip be tapped while the keyboard is open", async () => {
    const { UNSAFE_getAllByType } = await renderExploreScreen();
    const row = UNSAFE_getAllByType(ScrollView).find(
      (node) => node.props.testID === "region-filter-row",
    );

    expect(row?.props.keyboardShouldPersistTaps).toBe("handled");
  });
});

describe("ExploreScreen header placement", () => {
  it.each([
    ["portrait phone", PORTRAIT_PHONE],
    ["portrait phone at 2x text", { width: 411, height: 914, fontScale: 2 }],
    ["small portrait phone", { width: 360, height: 640, fontScale: 1 }],
    ["landscape tablet", { width: 1280, height: 800, fontScale: 1 }],
    ["height at the threshold", { width: 960, height: 600, fontScale: 1 }],
  ])("pins search and chips above the list on a %s", async (_name, size) => {
    setWindow(size);
    const screen = await renderExploreScreen();

    expect(isInList(screen, "search-input")).toBe(false);
    expect(isInList(screen, "region-filter-row")).toBe(false);
    expect(screen.UNSAFE_getByType(FlatList).props.removeClippedSubviews).toBeUndefined();
  });

  it.each([
    ["landscape phone", LANDSCAPE_PHONE],
    ["height just under the threshold", { width: 960, height: 599, fontScale: 1 }],
    ["small phone at 1.3x text", { width: 360, height: 640, fontScale: 1.3 }],
    ["landscape tablet at 2x text", { width: 1280, height: 800, fontScale: 2 }],
  ])("scrolls search and chips with the list on a %s", async (_name, size) => {
    setWindow(size);
    const screen = await renderExploreScreen();

    expect(isInList(screen, "search-input")).toBe(true);
    expect(isInList(screen, "region-filter-row")).toBe(true);
    expect(screen.UNSAFE_getByType(FlatList).props.removeClippedSubviews).toBe(false);
  });

  it.each([
    ["pinned", PORTRAIT_PHONE],
    ["in the list", LANDSCAPE_PHONE],
  ])("does not remount the search bar while typing when it is %s", async (_name, size) => {
    setWindow(size);
    const { getByTestId } = await renderExploreScreen();

    fireEvent.changeText(getByTestId("search-input"), "a");
    fireEvent.changeText(getByTestId("search-input"), "an");
    fireEvent.changeText(getByTestId("search-input"), "zzzznonexistentzzzz");

    expect(mockSearchBarMounted).toHaveBeenCalledTimes(1);
  });

  it("keeps the search text and selected region across rotation", async () => {
    const { getByTestId, getByLabelText, rerender } = await renderExploreScreen();
    fireEvent.press(getByLabelText("Europe"));
    fireEvent.changeText(getByTestId("search-input"), "Andorra");

    for (const size of [LANDSCAPE_PHONE, PORTRAIT_PHONE]) {
      setWindow(size);
      rerender(makeElement());

      expect(getByTestId("search-input").props.value).toBe("Andorra");
      expect(getByLabelText("Europe").props.accessibilityState).toEqual({ selected: true });
      expect(getByTestId("compare-AD")).toBeTruthy();
    }
  });
});

describe("ExploreScreen loading and empty states", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ["portrait", PORTRAIT_PHONE],
    ["landscape", LANDSCAPE_PHONE],
  ])("shows the skeleton and no 'no results' while loading in %s", async (_name, size) => {
    jest.spyOn(countriesUtils, "fetchCountries").mockReturnValue(new Promise(() => {}));
    setWindow(size);
    const { getByTestId, queryByText } = await renderExploreScreen();

    expect(getByTestId("explore-skeleton")).toBeTruthy();
    expect(queryByText(/no countries/i)).toBeNull();
  });

  it("keeps the search text and selected chip when no country matches", async () => {
    const { getByTestId, getByLabelText, getByText, queryByTestId } = await renderExploreScreen();

    fireEvent.press(getByLabelText("Asia"));
    fireEvent.changeText(getByTestId("search-input"), "zzzznonexistentzzzz");

    expect(getByTestId("search-input").props.value).toBe("zzzznonexistentzzzz");
    expect(getByLabelText("Asia").props.accessibilityState).toEqual({ selected: true });
    expect(getByText(/no countries/i)).toBeTruthy();
    expect(queryByTestId("explore-skeleton")).toBeNull();
  });
});

describe("ExploreScreen sliding chip indicator", () => {
  const KEYS = ["all", "europe", "asia", "americas", "africa", "oceania"];
  // Distinct, non-uniform geometry so any hardcoded width or offset would show.
  const layoutOf = (i: number) => ({ x: 8 + i * 97 + i * i, y: 0, width: 61 + i * 13, height: 48 });

  const layoutAllChips = (screen: Screen) =>
    act(() => {
      KEYS.forEach((key, i) => {
        fireEvent(screen.getByTestId(`region-chip-${key}`), "layout", {
          nativeEvent: { layout: layoutOf(i) },
        });
      });
    });

  const sharedValueSetTo = (value: number) =>
    (useSharedValue as jest.Mock).mock.results.some((r) => r.value.value === value);

  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  // A view mounted after its shared values were set keeps the initial style
  // (width 0) on a device, so the indicator has to exist before the first measurement.
  it("keeps a hidden indicator mounted until the chips are measured", async () => {
    const screen = await renderExploreScreen();
    const indicator = () => screen.getByTestId("region-indicator", { includeHiddenElements: true });
    expect(StyleSheet.flatten(indicator().props.style).opacity).toBe(0);

    layoutAllChips(screen);
    expect(StyleSheet.flatten(indicator().props.style).opacity).toBe(1);
  });

  it("snaps to the active chip on first layout without sliding in from zero", async () => {
    const screen = await renderExploreScreen();
    layoutAllChips(screen);

    expect(screen.getByTestId("region-indicator", { includeHiddenElements: true })).toBeTruthy();
    expect(withSpring).not.toHaveBeenCalled();
    expect(sharedValueSetTo(layoutOf(0).x)).toBe(true);
    expect(sharedValueSetTo(layoutOf(0).width)).toBe(true);
  });

  it("slides to the measured position and width of the newly selected chip", async () => {
    const screen = await renderExploreScreen();
    layoutAllChips(screen);

    fireEvent.press(screen.getByLabelText("Asia"));

    expect(withSpring).toHaveBeenCalledWith(layoutOf(2).x, motion.spring.soft);
    expect(withSpring).toHaveBeenCalledWith(layoutOf(2).width, motion.spring.soft);
  });

  // onLayout reports `x` from the physical left in both directions, but RN swaps
  // `left` and `right` in RTL, so the anchor has to be named `right` there.
  it.each([
    ["left-to-right", false, 0, undefined],
    ["right-to-left", true, undefined, 0],
  ])("anchors the indicator at the physical left in %s", async (_name, isRTL, left, right) => {
    const rtl = jest.replaceProperty(I18nManager, "isRTL", isRTL);
    try {
      const screen = await renderExploreScreen();
      layoutAllChips(screen);
      fireEvent.press(screen.getByLabelText("Asia"));

      const style = StyleSheet.flatten(
        screen.getByTestId("region-indicator", { includeHiddenElements: true }).props.style,
      );
      expect([style.left, style.right]).toEqual([left, right]);
      expect(withSpring).toHaveBeenCalledWith(layoutOf(2).x, motion.spring.soft);
    } finally {
      rtl.restore();
    }
  });

  it("jumps without animation under reduced motion", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderExploreScreen();
    layoutAllChips(screen);
    fireEvent.press(screen.getByLabelText("Asia"));

    expect(withSpring).not.toHaveBeenCalled();
    expect(sharedValueSetTo(layoutOf(2).x)).toBe(true);
    expect(screen.getByTestId("region-indicator", { includeHiddenElements: true })).toBeTruthy();
  });

  it("does not animate when only the selected chip is re-measured (e.g. font scale change)", async () => {
    const screen = await renderExploreScreen();
    layoutAllChips(screen);
    act(() => {
      fireEvent(screen.getByTestId("region-chip-all"), "layout", {
        nativeEvent: { layout: { x: 8, y: 0, width: 120, height: 96 } },
      });
    });
    expect(withSpring).not.toHaveBeenCalled();
    expect(sharedValueSetTo(120)).toBe(true);
  });

  it("is decorative and sits behind the chips so it never takes a touch", async () => {
    const screen = await renderExploreScreen();
    layoutAllChips(screen);
    const indicator = screen.getByTestId("region-indicator", { includeHiddenElements: true });
    expect(indicator.props.pointerEvents).toBe("none");
    expect(indicator.props.importantForAccessibility).toBe("no-hide-descendants");
  });

  it("drops the chip fill only once the indicator is placed, so the selection never flickers", async () => {
    const screen = await renderExploreScreen();
    const fill = () => StyleSheet.flatten(screen.getByLabelText("All").props.style).backgroundColor;
    layoutAllChips(screen);
    // Layout effect places the indicator in the same commit that drops the fill
    expect(screen.getByTestId("region-indicator", { includeHiddenElements: true })).toBeTruthy();
    expect(fill()).toBe("transparent");
  });

  it("lets the indicator show through the selected chip", async () => {
    const screen = await renderExploreScreen();
    layoutAllChips(screen);
    const selected = StyleSheet.flatten(screen.getByLabelText("All").props.style);
    const other = StyleSheet.flatten(screen.getByLabelText("Asia").props.style);
    expect(selected.backgroundColor).toBe("transparent");
    expect(other.backgroundColor).not.toBe("transparent");
  });

  describe.each([
    ["light", lightTheme],
    ["dark", darkTheme],
  ])("%s theme", (_name, theme) => {
    it("keeps the active chip text >= 4.5:1 on the indicator fill", () => {
      const styles = getStyles({ ...theme, isDarkMode: theme === darkTheme });
      const fill = StyleSheet.flatten(styles.regionFilterIndicator).backgroundColor as string;
      const text = StyleSheet.flatten(styles.regionFilterChipTextActive).color as string;
      expect(fill).toBe(theme.colors.primaryFill);
      expect(ratio(over(parse(text), parse(fill)), parse(fill))).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("keeps every chip's text unclipped at 2x font scale (scrollable row, free chip height)", async () => {
    setWindow({ width: 320, height: 914, fontScale: 2 });
    const screen = await renderExploreScreen();
    const row = StyleSheet.flatten(screen.getByTestId("region-filter-row").props.style);
    expect(row.height).toBeUndefined();
    for (const label of CHIP_LABELS) {
      const chip = StyleSheet.flatten(screen.getByLabelText(label).props.style);
      expect(chip.height).toBeUndefined();
      expect(chip.maxWidth).toBeUndefined();
    }
    for (const text of CHIP_LABELS.map((l) => screen.getAllByText(l)[0])) {
      expect(text.props.numberOfLines).toBeUndefined();
    }
    expect(screen.UNSAFE_getAllByType(ScrollView)[0].props.horizontal).toBe(true);
  });
});
