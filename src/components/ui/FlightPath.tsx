import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { useTheme } from "../../../context/ThemeContext";
import { useScreenActive } from "../../../hooks/useScreenActive";
import { bezierAngle, bezierPoint, type Pt } from "../../../utils/motion/bezier";

export interface FlightPathProps {
  width: number;
  height: number;
  /** Cubic Bezier the plane flies along. */
  path: [Pt, Pt, Pt, Pt];
  /** Take-off point, marked by a small ping ring. */
  origin: Pt;
}

const CYCLE_MS = 5600;
const PLANE_SIZE = 24;
const PING_SIZE = 16;
// The plane glyph faces north-east, so it needs +45 degrees on top of the tangent.
const GLYPH_OFFSET = Math.PI / 4;
// Plane silhouette drawn facing east, rotated -45 degrees inside the SVG to face north-east.
const PLANE_PATH =
  "M22 12 L14 10 L10 3 L8 3 L10.5 10 L5 10.5 L3 8 L1.5 8 L2.5 12 L1.5 16 L3 16 L5 13.5 L10.5 14 L8 21 L10 21 L14 14 Z";

/**
 * A plane that takes off from `origin`, flies one Bezier arc while shrinking
 * continuously (1.15 to 0.06), fades out near the end of the cycle and then
 * waits for the next one. One shared `progress` value drives everything on the
 * UI thread. Pauses while the screen is unfocused or the app is backgrounded.
 * Callers must not render it when motion is reduced.
 */
export function FlightPath({ width, height, path, origin }: FlightPathProps) {
  const { theme } = useTheme();
  const active = useScreenActive();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    if (!active) return;
    progress.value = withRepeat(
      withTiming(1, { duration: CYCLE_MS, easing: Easing.bezier(0.35, 0.1, 0.55, 1) }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [active, progress]);

  const planeStyle = useAnimatedStyle(() => {
    const p = bezierPoint(progress.value, path);
    const angle = bezierAngle(progress.value, path) + GLYPH_OFFSET;
    return {
      opacity: interpolate(progress.value, [0, 0.06, 0.78, 0.88, 1], [0, 1, 1, 0, 0]),
      transform: [
        { translateX: p.x - PLANE_SIZE / 2 },
        { translateY: p.y - PLANE_SIZE / 2 },
        { rotate: `${angle}rad` },
        { scale: interpolate(progress.value, [0, 0.06, 0.88, 1], [0.25, 1.15, 0.06, 0.06]) },
      ],
    };
  });

  const pingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.03, 0.2, 1], [0, 0.9, 0, 0]),
    transform: [
      {
        scale: interpolate(progress.value, [0, 0.2], [0.5, 2.2], Extrapolation.CLAMP),
      },
    ],
  }));

  return (
    <View
      testID="flight-path"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.layer, { width, height }]}
    >
      <Animated.View
        testID="flight-ping"
        style={[
          styles.ping,
          {
            left: origin.x - PING_SIZE / 2,
            top: origin.y - PING_SIZE / 2,
            borderColor: theme.colors.onAccent,
          },
          pingStyle,
        ]}
      />
      <Animated.View testID="flight-plane" style={[styles.plane, planeStyle]}>
        <Svg width={PLANE_SIZE} height={PLANE_SIZE} viewBox="0 0 24 24">
          <Path d={PLANE_PATH} fill={theme.colors.onAccent} rotation={-45} origin="12, 12" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", left: 0, top: 0 },
  plane: { position: "absolute", left: 0, top: 0, width: PLANE_SIZE, height: PLANE_SIZE },
  ping: {
    position: "absolute",
    width: PING_SIZE,
    height: PING_SIZE,
    borderRadius: PING_SIZE / 2,
    borderWidth: 2,
  },
});
