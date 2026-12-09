import React from "react";
import { act, render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, StyleSheet } from "react-native";
import { NavigationContext } from "@react-navigation/native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  withRepeat,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { ScreenBackground } from "../ScreenBackground";
import { ThemeProvider } from "../../../context/ThemeContext";
import { lightTheme, darkTheme } from "../../../theme/tokens";

// NOTE: ThemeProvider renders a SplashScreen placeholder while it loads the
// persisted theme preference from AsyncStorage, and only mounts `children`
// once that resolves. We use the `findBy*` (async, auto-retrying) query for
// the first assertion in each test so it waits for the real content to
// mount rather than racing the splash screen.
const TEST_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderScreenBackground(ui: React.ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe("ScreenBackground Component", () => {
  describe("Component Definition", () => {
    it("should be a React component", () => {
      expect(typeof ScreenBackground).toBe("function");
    });
  });

  describe("Rendering", () => {
    it("should render without crashing", async () => {
      const { findByTestId } = renderScreenBackground(<ScreenBackground />);

      expect(await findByTestId("screen-background", { hidden: true })).toBeTruthy();
    });

    it("should render with a custom testID", async () => {
      const { findByTestId } = renderScreenBackground(
        <ScreenBackground testID="home-background" />,
      );

      expect(await findByTestId("home-background", { hidden: true })).toBeTruthy();
    });

    it('should default to the "screen-background" testID', async () => {
      const { findByTestId, queryByTestId } = renderScreenBackground(<ScreenBackground />);

      expect(await findByTestId("screen-background", { hidden: true })).toBeTruthy();
      expect(queryByTestId("home-background", { hidden: true })).toBeNull();
    });

    it("should render the animated backdrop layers", async () => {
      const { findByTestId } = renderScreenBackground(<ScreenBackground />);

      await findByTestId("screen-background", { hidden: true });
      expect(await findByTestId("screen-background-blobs", { hidden: true })).toBeTruthy();
      expect(await findByTestId("screen-background-grid", { hidden: true })).toBeTruthy();
      expect(await findByTestId("screen-background-globe", { hidden: true })).toBeTruthy();
    });

    it("should merge extra style onto the background layer", async () => {
      const { findByTestId } = renderScreenBackground(
        <ScreenBackground style={{ opacity: 0.5 }} />,
      );

      const root = await findByTestId("screen-background", { hidden: true });
      expect(StyleSheet.flatten(root.props.style)).toEqual(
        expect.objectContaining({ opacity: 0.5 }),
      );
    });
  });

  describe("Gradient Prop", () => {
    it('should accept a "home" gradient', async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(
        <ScreenBackground gradient="home" testID="bg" />,
      );

      await findByTestId("bg", { hidden: true });
      expect(
        UNSAFE_getAllByType(LinearGradient).find((n) => n.props.testID === "bg-tint")!.props.colors,
      ).toEqual(lightTheme.gradients.home);
    });

    it('should accept an "explore" gradient', async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(
        <ScreenBackground gradient="explore" testID="bg" />,
      );

      await findByTestId("bg", { hidden: true });
      expect(
        UNSAFE_getAllByType(LinearGradient).find((n) => n.props.testID === "bg-tint")!.props.colors,
      ).toEqual(lightTheme.gradients.explore);
    });

    it('should accept a "map" gradient', async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(
        <ScreenBackground gradient="map" testID="bg" />,
      );

      await findByTestId("bg", { hidden: true });
      expect(
        UNSAFE_getAllByType(LinearGradient).find((n) => n.props.testID === "bg-tint")!.props.colors,
      ).toEqual(lightTheme.gradients.map);
    });

    it('should fall back to the "default" gradient when no gradient prop is given', async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(
        <ScreenBackground testID="bg" />,
      );

      await findByTestId("bg", { hidden: true });
      expect(
        UNSAFE_getAllByType(LinearGradient).find((n) => n.props.testID === "bg-tint")!.props.colors,
      ).toEqual(lightTheme.gradients.default);
    });

    it('should fall back to the "default" gradient for an unrecognised gradient key', async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(
        // @ts-expect-error deliberately passing an invalid gradient key to
        // exercise the `theme.gradients[gradient] ?? theme.gradients.default`
        // fallback.
        <ScreenBackground gradient="not-a-real-gradient" testID="bg" />,
      );

      await findByTestId("bg", { hidden: true });
      expect(
        UNSAFE_getAllByType(LinearGradient).find((n) => n.props.testID === "bg-tint")!.props.colors,
      ).toEqual(lightTheme.gradients.default);
    });
  });

  describe("Theme Tokens", () => {
    it("should apply the theme gradient opacity to the gradient tint layer", async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(<ScreenBackground />);

      await findByTestId("screen-background", { hidden: true });
      const tint = UNSAFE_getAllByType(LinearGradient).find(
        (n) => n.props.testID === "screen-background-tint",
      );
      expect(StyleSheet.flatten(tint!.props.style).opacity).toBe(
        lightTheme.overlay.gradientOpacity,
      );
    });

    it("should paint backdrop.a -> theme background -> backdrop.b as the base gradient", async () => {
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(<ScreenBackground />);

      await findByTestId("screen-background", { hidden: true });
      const base = UNSAFE_getAllByType(LinearGradient).find(
        (n) => n.props.testID === "screen-background-base",
      );
      expect(base!.props.colors).toEqual([
        lightTheme.backdrop.a,
        lightTheme.colors.background,
        lightTheme.backdrop.b,
      ]);
    });
  });

  describe("Motion", () => {
    beforeEach(() => {
      jest.clearAllMocks();
      (useReducedMotion as jest.Mock).mockReturnValue(false);
      (useAnimatedStyle as jest.Mock).mockReturnValue({ transform: [{ rotate: "45deg" }] });
    });

    it("applies the animated rotation style to the globe layer", async () => {
      const { findByTestId } = renderScreenBackground(<ScreenBackground />);

      const globe = await findByTestId("screen-background-globe", { hidden: true });
      expect(StyleSheet.flatten(globe.props.style)).toEqual(
        expect.objectContaining({ transform: [{ rotate: "45deg" }] }),
      );
    });

    it("leaves the globe layer without an animation style when motion is reduced", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const { findByTestId } = renderScreenBackground(<ScreenBackground />);

      const globe = await findByTestId("screen-background-globe", { hidden: true });
      expect(StyleSheet.flatten(globe.props.style).transform).toBeUndefined();
    });

    it("cancels animations on unmount", async () => {
      const { findByTestId, unmount } = renderScreenBackground(<ScreenBackground />);

      await findByTestId("screen-background", { hidden: true });
      (cancelAnimation as jest.Mock).mockClear();
      unmount();
      expect(cancelAnimation).toHaveBeenCalled();
    });

    it("is unreachable by touch and hidden from accessibility", async () => {
      const { findByTestId } = renderScreenBackground(<ScreenBackground />);

      const root = await findByTestId("screen-background", { hidden: true });
      expect(root.props.pointerEvents).toBe("none");
      expect(root.props.importantForAccessibility).toBe("no-hide-descendants");
    });
  });

  describe("Loop pausing", () => {
    type Listener = () => void;
    let listeners: Record<string, Listener[]>;
    let focused: boolean;
    let appStateHandlers: ((s: string) => void)[];
    let removeAppState: jest.Mock;

    const originalAppState = AppState.currentState;
    const setCurrentState = (state: string) =>
      Object.defineProperty(AppState, "currentState", {
        value: state,
        configurable: true,
        writable: true,
      });

    const fakeNavigation = () => ({
      isFocused: () => focused,
      addListener: (event: string, cb: Listener) => {
        (listeners[event] ??= []).push(cb);
        return () => {
          listeners[event] = listeners[event].filter((l) => l !== cb);
        };
      },
    });
    const emit = (event: string) => act(() => listeners[event]?.forEach((l) => l()));
    const setAppState = (state: string) => act(() => appStateHandlers.forEach((h) => h(state)));

    function renderInNavigator() {
      return renderScreenBackground(
        <NavigationContext.Provider value={fakeNavigation() as never}>
          <ScreenBackground />
        </NavigationContext.Provider>,
      );
    }

    beforeEach(() => {
      jest.clearAllMocks();
      (useReducedMotion as jest.Mock).mockReturnValue(false);
      listeners = {};
      focused = true;
      appStateHandlers = [];
      removeAppState = jest.fn();
      setCurrentState("active");
      jest.spyOn(AppState, "addEventListener").mockImplementation(((
        _e: string,
        h: (s: string) => void,
      ) => {
        appStateHandlers.push(h);
        return { remove: removeAppState };
      }) as never);
    });

    afterEach(() => {
      setCurrentState(originalAppState);
      jest.restoreAllMocks();
    });

    it("starts the infinite rotation loop when focused, active and not reduced", async () => {
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      expect(withRepeat).toHaveBeenCalledWith(expect.anything(), -1, false);
    });

    it("does not start the loop when motion is reduced", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      expect(withRepeat).not.toHaveBeenCalled();
    });

    it("does not start the loop when the screen is not focused", async () => {
      focused = false;
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      expect(withRepeat).not.toHaveBeenCalled();
    });

    it("does not start the loop when the app is in the background", async () => {
      setCurrentState("background");
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      expect(withRepeat).not.toHaveBeenCalled();
    });

    it("pauses on blur and resumes on focus", async () => {
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      (withRepeat as jest.Mock).mockClear();
      (cancelAnimation as jest.Mock).mockClear();

      focused = false;
      emit("blur");
      expect(cancelAnimation).toHaveBeenCalled();
      expect(withRepeat).not.toHaveBeenCalled();

      focused = true;
      emit("focus");
      expect(withRepeat).toHaveBeenCalledTimes(1);
    });

    it("pauses when the app is backgrounded and resumes when it becomes active", async () => {
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      (withRepeat as jest.Mock).mockClear();
      (cancelAnimation as jest.Mock).mockClear();

      setAppState("background");
      expect(cancelAnimation).toHaveBeenCalled();
      expect(withRepeat).not.toHaveBeenCalled();

      setAppState("active");
      expect(withRepeat).toHaveBeenCalledTimes(1);
    });

    it("stays paused while only one of focus or app state is restored", async () => {
      const { findByTestId } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      focused = false;
      emit("blur");
      setAppState("inactive");
      (withRepeat as jest.Mock).mockClear();

      focused = true;
      emit("focus");
      expect(withRepeat).not.toHaveBeenCalled();
    });

    it("removes the AppState and navigation listeners on unmount", async () => {
      const { findByTestId, unmount } = renderInNavigator();
      await findByTestId("screen-background", { hidden: true });
      expect(listeners.focus).toHaveLength(1);
      unmount();
      expect(removeAppState).toHaveBeenCalledTimes(1);
      expect(listeners.focus).toHaveLength(0);
      expect(listeners.blur).toHaveLength(0);
    });
  });

  describe("Dark theme", () => {
    it("renders with the dark theme persisted", async () => {
      await AsyncStorage.setItem("app_theme_preference", "dark");
      const { findByTestId, UNSAFE_getAllByType } = renderScreenBackground(<ScreenBackground />);

      await findByTestId("screen-background", { hidden: true });
      const base = UNSAFE_getAllByType(LinearGradient).find(
        (n) => n.props.testID === "screen-background-base",
      );
      expect(base!.props.colors).toEqual([
        darkTheme.backdrop.a,
        darkTheme.colors.background,
        darkTheme.backdrop.b,
      ]);
      await AsyncStorage.removeItem("app_theme_preference");
    });
  });
});

describe("ScreenBackground dark theme tokens", () => {
  it("exposes a distinct scrim/gradient-opacity pair from the light theme", () => {
    // Sanity-checks the fixtures this suite relies on: dark and light theme
    // overlays must differ, otherwise the "Theme Tokens" tests above could
    // pass even if ScreenBackground ignored `useTheme()` entirely.
    expect(darkTheme.backdrop.a).not.toBe(lightTheme.backdrop.a);
    expect(darkTheme.overlay.gradientOpacity).not.toBe(lightTheme.overlay.gradientOpacity);
  });
});
