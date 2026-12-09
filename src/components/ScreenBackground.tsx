import React, { useContext, useEffect, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { NavigationContext } from "@react-navigation/native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Line,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useTheme } from "../../context/ThemeContext";
import { useMotion } from "../../hooks/useMotion";
import { useThemeFade } from "../../hooks/useThemeFade";
import type { ThemeGradients } from "../../theme/tokens";

export interface ScreenBackgroundProps {
  /**
   * Which brand gradient to tint the background with. Falls back to the
   * neutral `default` gradient for screens with no specific section
   * branding (e.g. Settings).
   */
  gradient?: keyof ThemeGradients;
  /** Extra style merged onto the outer background layer. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const GLOBE_SIZE = 520;
const GLOBE_CENTER = GLOBE_SIZE / 2;
const GLOBE_PERIOD_MS = 120_000;
const DOT_SPACING = 22;
// Blobs and dots are laid out in a fixed viewBox and scaled with "slice", so
// no layout measurement (and no re-render on resize) is needed.
const VIEWBOX_W = 390;
const VIEWBOX_H = 844;
const BASE_LOCATIONS = [0, 0.45, 1] as const;
const BASE_START = { x: 0.3, y: 0 };
const BASE_END = { x: 0.7, y: 1 };

/** Meridians and parallels of a wireframe globe, drawn in one static SVG. */
function GlobeLines({ color }: { color: string }) {
  return (
    <Svg width={GLOBE_SIZE} height={GLOBE_SIZE} viewBox={`0 0 ${GLOBE_SIZE} ${GLOBE_SIZE}`}>
      <Circle
        cx={GLOBE_CENTER}
        cy={GLOBE_CENTER}
        r={GLOBE_CENTER - 1}
        stroke={color}
        strokeWidth={1}
        fill="none"
      />
      {[0.3, 0.6, 0.85].map((k) => (
        <Ellipse
          key={`m${k}`}
          cx={GLOBE_CENTER}
          cy={GLOBE_CENTER}
          rx={GLOBE_CENTER * k}
          ry={GLOBE_CENTER - 1}
          stroke={color}
          strokeWidth={1}
          fill="none"
        />
      ))}
      {[-0.6, -0.3, 0, 0.3, 0.6].map((k) => {
        const y = GLOBE_CENTER + GLOBE_CENTER * k;
        const half = Math.sqrt(GLOBE_CENTER * GLOBE_CENTER - (GLOBE_CENTER * k) ** 2);
        return (
          <Line
            key={`p${k}`}
            x1={GLOBE_CENTER - half}
            x2={GLOBE_CENTER + half}
            y1={y}
            y2={y}
            stroke={color}
            strokeWidth={1}
          />
        );
      })}
    </Svg>
  );
}

/** True while the owning navigation screen is focused (always true outside a navigator). */
function useScreenFocused(): boolean {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => navigation?.isFocused() ?? true);

  useEffect(() => {
    if (!navigation) return;
    setFocused(navigation.isFocused());
    const offFocus = navigation.addListener("focus", () => setFocused(true));
    const offBlur = navigation.addListener("blur", () => setFocused(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);

  return focused;
}

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);

  return active;
}

/**
 * Shared full-bleed screen background: a theme gradient
 * (`backdrop.a -> background -> backdrop.b`), three soft radial blobs, a dot
 * grid and a slowly rotating wireframe globe, plus a faint brand-gradient
 * tint per section.
 *
 * Renders as an absolutely-positioned, touch-transparent layer that fills its
 * parent; mount it as the first child of a `flex: 1` container:
 *
 * ```tsx
 * <View style={{ flex: 1 }}>
 *   <ScreenBackground gradient="home" />
 *   <ScrollView>...</ScrollView>
 * </View>
 * ```
 *
 * Performance: the only moving part is the globe, driven by one Reanimated
 * shared value on the UI thread, so there is no JS work per frame. The loop
 * stops when motion is reduced, the screen is blurred, or the app is in the
 * background.
 */
export function ScreenBackground({
  gradient = "default",
  style,
  testID = "screen-background",
}: ScreenBackgroundProps) {
  const { theme } = useTheme();
  const { reduced } = useMotion();
  const focused = useScreenFocused();
  const appActive = useAppActive();
  const gradientColors = theme.gradients[gradient] ?? theme.gradients.default;
  const { backdrop } = theme;
  const baseColors = [backdrop.a, theme.colors.background, backdrop.b] as const;
  // On a theme change the previous base gradient stays on top and fades out (D6).
  const { from: previousBase, fadeStyle: baseFadeStyle } = useThemeFade(
    baseColors,
    baseColors.join("|"),
  );

  const rotation = useSharedValue(0);
  const rotationStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const loopActive = !reduced && focused && appActive;

  useEffect(() => {
    if (loopActive) {
      const start = rotation.value % 360;
      rotation.value = start;
      rotation.value = withRepeat(
        withTiming(start + 360, { duration: GLOBE_PERIOD_MS, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      cancelAnimation(rotation);
    }
    return () => cancelAnimation(rotation);
  }, [loopActive, rotation]);

  return (
    <View
      testID={testID}
      style={[StyleSheet.absoluteFillObject, styles.root, style]}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <LinearGradient
        testID={`${testID}-base`}
        colors={baseColors}
        locations={BASE_LOCATIONS}
        start={BASE_START}
        end={BASE_END}
        style={StyleSheet.absoluteFillObject}
      />
      {previousBase ? (
        <Animated.View
          testID={`${testID}-fade`}
          pointerEvents="none"
          style={[StyleSheet.absoluteFillObject, baseFadeStyle]}
        >
          <LinearGradient
            testID={`${testID}-fade-gradient`}
            colors={previousBase}
            locations={BASE_LOCATIONS}
            start={BASE_START}
            end={BASE_END}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
      ) : null}
      <Svg
        testID={`${testID}-blobs`}
        style={StyleSheet.absoluteFillObject}
        width="100%"
        height="100%"
        viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          {(["a", "b", "c"] as const).map((key) => (
            <RadialGradient key={key} id={`blob-${key}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={backdrop[key]} stopOpacity={0.9} />
              <Stop offset="1" stopColor={backdrop[key]} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Circle cx={VIEWBOX_W - 20} cy={30} r={190} fill="url(#blob-a)" />
        <Circle cx={20} cy={VIEWBOX_H - 190} r={170} fill="url(#blob-b)" />
        <Circle cx={VIEWBOX_W} cy={VIEWBOX_H * 0.5} r={140} fill="url(#blob-c)" opacity={0.6} />
      </Svg>
      <Svg
        testID={`${testID}-grid`}
        style={StyleSheet.absoluteFillObject}
        width="100%"
        height="100%"
        viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <Pattern id="dots" width={DOT_SPACING} height={DOT_SPACING} patternUnits="userSpaceOnUse">
            <Circle cx={1} cy={1} r={1} fill={backdrop.grid} />
          </Pattern>
        </Defs>
        <Rect width={VIEWBOX_W} height={VIEWBOX_H} fill="url(#dots)" />
      </Svg>
      <Animated.View
        testID={`${testID}-globe`}
        renderToHardwareTextureAndroid
        style={[styles.globe, !reduced && rotationStyle]}
      >
        <GlobeLines color={backdrop.grid} />
      </Animated.View>
      {/* Brand gradient tint: subtle per-section colour identity. */}
      <LinearGradient
        testID={`${testID}-tint`}
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFillObject, { opacity: theme.overlay.gradientOpacity }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: "hidden" },
  globe: {
    position: "absolute",
    width: GLOBE_SIZE,
    height: GLOBE_SIZE,
    top: "12%",
    left: "50%",
    marginLeft: -GLOBE_CENTER,
  },
});

export default ScreenBackground;
