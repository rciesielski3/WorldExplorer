import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../context/ThemeContext";
import { useMinuteClock } from "../../../hooks/useMinuteClock";
import { useMotion } from "../../../hooks/useMotion";
import { useScreenActive } from "../../../hooks/useScreenActive";
import { getLocalizedCountryName, type Country } from "../../../utils/countries";
import { FLAG_ASSETS } from "../../../utils/flagAssets";
import { formatCapitalTime } from "../../../utils/capitalTime";
import { getDayIndex } from "../../../utils/dailyCountry";
import { commonTokens } from "../../../theme/tokens";
import { FlightPath } from "./FlightPath";
import { REGION_KEYS } from "./region";

export interface HeroDailyCountryProps {
  country: Country;
  onPress: () => void;
  /** Called when the country of the day has rolled over (UTC midnight). */
  onExpire?: () => void;
  /** Stops the loops (globe, plane, CTA shimmer) while another climax plays. */
  paused?: boolean;
}

const GLOBE_SIZE = 190;
const GLOBE_VIEWBOX = 200;
const GLOBE_RADIUS = 92;
const GLOBE_PERIOD_MS = 6000;
const SHIMMER_PERIOD_MS = 3200;
const SHIMMER_WIDTH = 56;
const FLAG_WIDTH = 72;
const FLAG_HEIGHT = 54;
/** The route is the full take-off arc scaled about its origin by this factor. */
const FLIGHT_SCALE = 1 / 3;

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

function Meridian({
  phase,
  offset,
  stroke,
}: {
  phase: { value: number };
  offset: number;
  stroke: string;
}) {
  const animatedProps = useAnimatedProps(() => ({
    rx: GLOBE_RADIUS * Math.abs(Math.cos(Math.PI * (phase.value + offset))),
  }));
  return (
    <AnimatedEllipse
      cx={GLOBE_VIEWBOX / 2}
      cy={GLOBE_VIEWBOX / 2}
      rx={GLOBE_RADIUS}
      ry={GLOBE_RADIUS}
      fill="none"
      stroke={stroke}
      strokeWidth={1.2}
      animatedProps={animatedProps}
    />
  );
}

/** Wireframe globe: three meridians sweep around while the screen is active. */
function HeroGlobe({ animate }: { animate: boolean }) {
  const { theme } = useTheme();
  const phase = useSharedValue(0);
  const stroke = theme.colors.onAccent;

  useEffect(() => {
    phase.value = 0;
    if (!animate) return;
    phase.value = withRepeat(
      withTiming(1, { duration: GLOBE_PERIOD_MS, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(phase);
  }, [animate, phase]);

  const c = GLOBE_VIEWBOX / 2;
  return (
    <View
      style={styles.globe}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={GLOBE_SIZE} height={GLOBE_SIZE} viewBox={`0 0 ${GLOBE_VIEWBOX} ${GLOBE_VIEWBOX}`}>
        <Circle cx={c} cy={c} r={GLOBE_RADIUS} fill="none" stroke={stroke} strokeWidth={1.5} />
        <Ellipse
          cx={c}
          cy={c}
          rx={GLOBE_RADIUS}
          ry={30}
          fill="none"
          stroke={stroke}
          strokeWidth={1}
        />
        <Ellipse
          cx={c}
          cy={c}
          rx={GLOBE_RADIUS}
          ry={62}
          fill="none"
          stroke={stroke}
          strokeWidth={1}
        />
        {[0, 1 / 3, 2 / 3].map((offset) => (
          <Meridian key={offset} phase={phase} offset={offset} stroke={stroke} />
        ))}
      </Svg>
    </View>
  );
}

/**
 * Current time in the country's capital. Own component so the minute tick
 * re-renders only the pill, which also notices the UTC day rolling over.
 */
function LocalTimePill({ country, onExpire }: { country: Country; onExpire?: () => void }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const now = useMinuteClock();

  // getDailyCountry() switches country when the UTC day changes.
  const day = getDayIndex(new Date(now));
  const seenDay = useRef(day);
  useEffect(() => {
    if (day === seenDay.current) return;
    seenDay.current = day;
    onExpire?.();
  }, [day, onExpire]);

  const time = formatCapitalTime(country, new Date(now), i18n.language);
  if (!time) return null;
  const label = t("heroLocalTime", { time });
  return (
    <View
      accessible
      accessibilityLabel={`${t("dailyCountry")}. ${label}`}
      style={[
        styles.pill,
        { backgroundColor: theme.hero.scrim, borderColor: theme.colors.onAccent },
      ]}
    >
      <Text style={[styles.pillText, { color: theme.colors.onAccent }]}>{label}</Text>
    </View>
  );
}

/** Light streak across the CTA, at most once per SHIMMER_PERIOD_MS. */
function CtaShimmer({ animate, color, width }: { animate: boolean; color: string; width: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    if (!animate) return;
    progress.value = withRepeat(
      withTiming(1, { duration: SHIMMER_PERIOD_MS, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [animate, progress]);

  // Sweeps during the first 25 % of the period, then rests off to the right.
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          progress.value,
          [0, 0.25, 1],
          [-SHIMMER_WIDTH * 1.5, width + SHIMMER_WIDTH, width + SHIMMER_WIDTH],
        ),
      },
      { skewX: "-20deg" },
    ],
  }));

  if (!animate || width <= 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.shimmer, { backgroundColor: color }, style]}
    />
  );
}

/**
 * Home hero for the country of the day: gradient card with a rotating
 * wireframe globe, a plane that takes off from it, the flag, facts from the
 * data and a call to action. Only the globe and the plane move continuously
 * (plus a CTA shimmer every 3.2 s); under reduced motion nothing loops.
 */
export function HeroDailyCountry({
  country,
  onPress,
  onExpire,
  paused = false,
}: HeroDailyCountryProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { reduced, entering } = useMotion();
  const active = useScreenActive();
  const animate = !reduced && active && !paused;
  const [size, setSize] = useState({ width: 0, height: 0 });

  const [ctaWidth, setCtaWidth] = useState(0);

  const { hero, colors } = theme;
  const name = getLocalizedCountryName(country, i18n.language);
  const regionKey = REGION_KEYS[country.region];
  const region = regionKey ? t(regionKey) : country.region;
  const subtitle = t("dailyCountrySubtitle", { capital: country.capital });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  };

  const flight = useMemo(() => {
    const w = size.width;
    const origin = { x: w - 64, y: 100 };
    const scaled = (x: number, y: number) => ({
      x: origin.x + (x - origin.x) * FLIGHT_SCALE,
      y: origin.y + (y - origin.y) * FLIGHT_SCALE,
    });
    const path: [typeof origin, typeof origin, typeof origin, typeof origin] = [
      origin,
      scaled(w - 20, 24),
      scaled(w * 0.5, -10),
      scaled(28, 70),
    ];
    return { origin, path };
  }, [size.width]);

  return (
    <Animated.View entering={entering(0)} style={styles.entering}>
      <View
        testID="hero-daily-country"
        onLayout={onLayout}
        style={[
          styles.container,
          theme.shadows.lg,
          {
            borderColor: hero.border,
            // Android draws elevation only for a view with a background.
            backgroundColor: hero.via,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <LinearGradient
          colors={[hero.from, hero.via, hero.to]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: hero.scrim }]}
        />
        <HeroGlobe animate={animate} />
        {animate && size.width > 0 && (
          <FlightPath
            width={size.width}
            height={size.height}
            path={flight.path}
            origin={flight.origin}
          />
        )}

        <LocalTimePill country={country} onExpire={onExpire} />

        <Image
          source={FLAG_ASSETS[country.flagPath]}
          style={styles.flag}
          resizeMode="contain"
          accessible={false}
        />
        <Text style={[styles.name, { color: colors.onAccent }]}>{name}</Text>
        <Text style={[styles.meta, { color: colors.onAccent }]}>
          {country.capital} · {region}
        </Text>

        <TouchableOpacity
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${name}. ${subtitle}. ${t("viewCountry")}`}
          activeOpacity={0.85}
          testID="hero-daily-country-cta"
          onLayout={(e) => setCtaWidth(e.nativeEvent.layout.width)}
          style={[styles.cta, { backgroundColor: colors.onAccent }]}
        >
          <CtaShimmer animate={animate} color={hero.from} width={ctaWidth} />
          <Text style={[styles.ctaText, { color: hero.via }]}>{t("viewCountry")}</Text>
          <MaterialCommunityIcons name="arrow-right" size={18} color={hero.via} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  entering: { width: "100%" },
  container: {
    borderRadius: commonTokens.borderRadius.xl,
    padding: commonTokens.spacing.md,
    borderWidth: 1,
    overflow: "hidden",
    width: "100%",
  },
  globe: {
    position: "absolute",
    right: -46,
    top: -30,
    width: GLOBE_SIZE,
    height: GLOBE_SIZE,
    opacity: 0.55,
  },
  pill: {
    alignSelf: "flex-start",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: commonTokens.borderRadius.full,
    paddingVertical: commonTokens.spacing.xs,
    paddingHorizontal: commonTokens.spacing.sm,
  },
  pillText: { ...commonTokens.typography.bodySm, fontVariant: ["tabular-nums"] },
  flag: {
    width: FLAG_WIDTH,
    height: FLAG_HEIGHT,
    marginTop: commonTokens.spacing.sm,
    borderRadius: commonTokens.borderRadius.sm,
  },
  // No lineHeight: the font's own metrics scale with the text and keep descenders whole.
  name: {
    fontFamily: commonTokens.typography.displayLg.fontFamily,
    fontSize: commonTokens.typography.displayLg.fontSize,
    marginTop: commonTokens.spacing.xs,
  },
  meta: { ...commonTokens.typography.bodyMd },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: commonTokens.spacing.xs,
    minHeight: commonTokens.touchTarget.minimum,
    marginTop: commonTokens.spacing.md,
    borderRadius: commonTokens.borderRadius.full,
    overflow: "hidden",
  },
  ctaText: { ...commonTokens.typography.button, flexShrink: 1 },
  shimmer: { position: "absolute", left: 0, top: 0, bottom: 0, width: SHIMMER_WIDTH, opacity: 0.3 },
});
