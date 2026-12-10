import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContext } from "@react-navigation/native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import MapScreen from "../MapScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { darkTheme, fixedColors, lightTheme } from "../../theme/tokens";
import "../../i18n";

const mockAnimateToRegion = jest.fn();
let mockMapProps: Record<string, unknown> = {};
const mockMarkerProps: Array<Record<string, unknown>> = [];

jest.mock("react-native-maps", () => {
  const React = require("react");
  const { View, Pressable } = require("react-native");
  const MapView = React.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
    React.useImperativeHandle(ref, () => ({ animateToRegion: mockAnimateToRegion }));
    mockMapProps = props;
    return <View testID="map-view">{props.children as React.ReactNode}</View>;
  });
  return {
    __esModule: true,
    default: MapView,
    Marker: (props: { onPress?: () => void; children?: React.ReactNode }) => {
      mockMarkerProps.push(props as Record<string, unknown>);
      return (
        <Pressable testID="map-marker" onPress={props.onPress}>
          {props.children}
        </Pressable>
      );
    },
    Callout: View,
  };
});

const reduced = useReducedMotion as jest.Mock;

// The Reanimated mock hands out a fresh `{ value }` per call and never runs
// worklets, so record the objects and find the info card's own shared value by
// probing which one its style worklet reads.
const sharedValues: Array<{ value: number }> = [];
// Identity, not equality: every shared value in the mock looks like `{ value: 0 }`.
const cancelledWith = (sv: object) =>
  (cancelAnimation as jest.Mock).mock.calls.some(([arg]) => arg === sv);
const cardProgress = () => {
  const calls = (useAnimatedStyle as jest.Mock).mock.calls;
  for (let i = calls.length - 1; i >= 0; i--) {
    const worklet = calls[i][0] as () => { opacity?: number; transform?: unknown };
    const probe = sharedValues.find((sv) => {
      const before = sv.value;
      sv.value = 0.5;
      const out = worklet();
      sv.value = before;
      return out.opacity === 0.5;
    });
    if (probe) return probe;
  }
  throw new Error("card progress value not found");
};

const makeNavigation = () => {
  const handlers: Record<string, Array<() => void>> = { focus: [], blur: [] };
  return {
    navigation: {
      goBack: jest.fn(),
      isFocused: () => true,
      addListener: (event: string, h: () => void) => {
        handlers[event].push(h);
        return () => undefined;
      },
    },
    emit: (event: "focus" | "blur") => act(() => handlers[event].forEach((h) => h())),
  };
};

const renderMap = async ({
  mode = "light",
  region: initialRegion = "Europe",
  navigation = makeNavigation().navigation,
}: { mode?: "light" | "dark"; region?: string; navigation?: unknown } = {}) => {
  await AsyncStorage.setItem("app_theme_preference", mode);
  const element = (region: string) => (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <NavigationContext.Provider value={navigation as never}>
          <MapScreen
            navigation={navigation as never}
            route={
              {
                key: "map",
                name: "Map",
                params: {
                  latitude: 10,
                  longitude: 20,
                  countryName: "Testland",
                  country: { name: "Testland", capital: "Testville", region, lat: 10, lng: 20 },
                },
              } as never
            }
          />
        </NavigationContext.Provider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
  const utils = render(element(initialRegion));
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return {
    ...utils,
    rerenderRegion: (next: string) => utils.rerender(element(next)),
  };
};

const originalOS = Platform.OS;
const setOS = (os: "android" | "ios") => {
  Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
};

describe("MapScreen polish", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    reduced.mockReturnValue(false);
    sharedValues.length = 0;
    (useSharedValue as jest.Mock).mockImplementation((value: number) => {
      const sv = { value };
      sharedValues.push(sv);
      return sv;
    });
    mockMarkerProps.length = 0;
    mockMapProps = {};
    await AsyncStorage.clear();
    setOS("android");
  });
  afterEach(() => {
    jest.useRealTimers();
    setOS(originalOS as "android" | "ios");
  });

  describe("map style", () => {
    it("passes the dark style on Android in dark mode", async () => {
      await renderMap({ mode: "dark" });
      const style = mockMapProps.customMapStyle as Array<{ stylers: Array<{ color?: string }> }>;
      expect(Array.isArray(style)).toBe(true);
      expect(style[0].stylers[0].color).toBe(fixedColors.mapDark.geometry);
    });

    it("passes no style in light mode", async () => {
      await renderMap({ mode: "light" });
      expect(mockMapProps.customMapStyle).toBeUndefined();
    });

    it("passes no style on iOS even in dark mode", async () => {
      setOS("ios");
      await renderMap({ mode: "dark" });
      expect(mockMapProps.customMapStyle).toBeUndefined();
    });
  });

  describe("marker", () => {
    it("tints the pin with the region colour and falls back to the default", async () => {
      const europe = await renderMap({ region: "Europe" });
      expect(europe.getByTestId("map-pin-icon").props.color).toBe(
        lightTheme.regionGradients.Europe[1],
      );
      europe.unmount();

      const other = await renderMap({ region: "Atlantis" });
      expect(other.getByTestId("map-pin-icon").props.color).toBe(
        lightTheme.regionGradients.default[1],
      );
    });

    it("uses the dark region colour in dark mode", async () => {
      const { getByTestId } = await renderMap({ region: "Asia", mode: "dark" });
      expect(getByTestId("map-pin-icon").props.color).toBe(darkTheme.regionGradients.Asia[1]);
    });

    it("stops tracking view changes once the pin has laid out", async () => {
      const { getByTestId } = await renderMap();
      expect(mockMarkerProps[mockMarkerProps.length - 1].tracksViewChanges).toBe(true);
      fireEvent(getByTestId("map-pin"), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 34, height: 34 } },
      });
      expect(mockMarkerProps[mockMarkerProps.length - 1].tracksViewChanges).toBe(false);
    });

    it("turns tracking off again after the colour changes, even without a new layout", async () => {
      const { getByTestId, rerenderRegion } = await renderMap({ region: "Europe" });
      const tracking = () => mockMarkerProps[mockMarkerProps.length - 1].tracksViewChanges;
      fireEvent(getByTestId("map-pin"), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 34, height: 34 } },
      });
      expect(tracking()).toBe(false);

      rerenderRegion("Asia");
      await act(async () => {});
      expect(tracking()).toBe(true);
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(tracking()).toBe(false);
    });

    it("flies to the marker on select", async () => {
      const { getByTestId } = await renderMap();
      mockAnimateToRegion.mockClear();
      fireEvent.press(getByTestId("map-marker"));
      expect(mockAnimateToRegion).toHaveBeenCalledTimes(1);
      const [region, duration] = mockAnimateToRegion.mock.calls[0];
      expect(region).toMatchObject({ latitude: 10, longitude: 20 });
      expect(duration).toBeGreaterThan(0);
    });

    it("flies instantly under reduced motion", async () => {
      reduced.mockReturnValue(true);
      const { getByTestId } = await renderMap();
      mockAnimateToRegion.mockClear();
      fireEvent.press(getByTestId("map-marker"));
      expect(mockAnimateToRegion.mock.calls[0][1]).toBe(0);
    });
  });

  describe("info card", () => {
    it("appears on select and disappears on close, with a spring in and a timing out", async () => {
      const { getByTestId, queryByTestId, getByLabelText } = await renderMap();
      expect(queryByTestId("map-info-card")).toBeNull();

      fireEvent.press(getByTestId("map-marker"));
      expect(getByTestId("map-info-card")).toBeTruthy();
      expect(withSpring).toHaveBeenCalledWith(1, expect.anything());

      fireEvent.press(getByLabelText("Close country information"));
      expect(withTiming).toHaveBeenCalledWith(0, expect.anything());
      // Stays mounted while it animates out ...
      expect(queryByTestId("map-info-card")).toBeTruthy();
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      // ... and is removed after.
      expect(queryByTestId("map-info-card")).toBeNull();
    });

    it("under reduced motion shows and hides the card without any animation", async () => {
      reduced.mockReturnValue(true);
      const { getByTestId, queryByTestId, getByLabelText } = await renderMap();
      (withSpring as jest.Mock).mockClear();
      (withTiming as jest.Mock).mockClear();

      fireEvent.press(getByTestId("map-marker"));
      expect(getByTestId("map-info-card")).toBeTruthy();
      expect(getByLabelText("Close country information")).toBeTruthy();

      fireEvent.press(getByLabelText("Close country information"));
      expect(queryByTestId("map-info-card")).toBeNull();
      expect(withSpring).not.toHaveBeenCalled();
      expect(withTiming).not.toHaveBeenCalled();
    });

    it("close control is at least 48dp", async () => {
      const { getByTestId, getByLabelText } = await renderMap();
      fireEvent.press(getByTestId("map-marker"));
      const style = getByLabelText("Close country information").props.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style.flat(5)) : style;
      expect(flat.minWidth).toBeGreaterThanOrEqual(48);
      expect(flat.minHeight).toBeGreaterThanOrEqual(48);
    });
  });

  describe("lifecycle", () => {
    it("cancels the card animation on blur", async () => {
      const nav = makeNavigation();
      const { getByTestId } = await renderMap({ navigation: nav.navigation });
      fireEvent.press(getByTestId("map-marker"));
      (cancelAnimation as jest.Mock).mockClear();
      const progress = cardProgress();
      nav.emit("blur");
      expect(cancelledWith(cardProgress())).toBe(true);
      expect(progress).toBeDefined();
    });

    it("cancels the card animation and pending hide timer on unmount", async () => {
      const { getByTestId, getByLabelText, unmount } = await renderMap();
      fireEvent.press(getByTestId("map-marker"));
      fireEvent.press(getByLabelText("Close country information"));
      (cancelAnimation as jest.Mock).mockClear();
      const errors = jest.spyOn(console, "error").mockImplementation(() => undefined);
      const progress = cardProgress();
      unmount();
      expect(cancelledWith(progress)).toBe(true);
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(jest.getTimerCount()).toBe(0);
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
    });
  });
});
