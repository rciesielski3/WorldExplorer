import React from "react";
import { render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StyleSheet } from "react-native";
import { cancelAnimation, useAnimatedStyle, useReducedMotion } from "react-native-reanimated";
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
