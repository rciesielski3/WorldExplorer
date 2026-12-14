import React, { useRef, useState, useCallback, useEffect, useMemo } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import MapView, { Marker, type Region } from "react-native-maps";
import { useSafeAreaInsets, type EdgeInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { StackScreenProps } from "@react-navigation/stack";

import { useTheme, type ThemeContextType } from "../context/ThemeContext";
import { commonTokens, fixedColors, motion, spacing } from "../theme/tokens";
import { useNavBarInset } from "../hooks/useNavBarInset";
import { useMotion } from "../hooks/useMotion";
import { useScreenActive } from "../hooks/useScreenActive";
import { getRegionGradient } from "../src/components/ui/region";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { FLAG_ASSETS } from "../utils/flagAssets";
import { triggerLightHaptic } from "../utils/haptics";
import { getLocalizedCountryName } from "../utils/countries";
import type { RootStackParamList } from "../types/navigation";

// Start offset of the hidden info card: any distance beyond its height, so it enters from below.
const CARD_SLIDE_DISTANCE = 400;
const CARD_PADDING = spacing.lg;
const CARD_CLOSE_OFFSET = spacing.xs;
const FLY_TO_MS = 450;
const PIN_SETTLE_MS = 500;
const ZOOM_MS = 280;

const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: fixedColors.mapDark.geometry }] },
  { elementType: "labels.text.fill", stylers: [{ color: fixedColors.mapDark.labelFill }] },
  { elementType: "labels.text.stroke", stylers: [{ color: fixedColors.mapDark.labelStroke }] },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: fixedColors.mapDark.water }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: fixedColors.mapDark.road }],
  },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  {
    featureType: "administrative",
    elementType: "geometry",
    stylers: [{ color: fixedColors.mapDark.administrative }],
  },
  {
    featureType: "landscape",
    elementType: "geometry",
    stylers: [{ color: fixedColors.mapDark.landscape }],
  },
];

interface CountryData {
  name: string;
  capital?: string;
  region?: string;
  flagPath?: string;
  lat?: number;
  lng?: number;
}

type MapScreenProps = StackScreenProps<RootStackParamList, "Map">;

const getInitialRouteData = (
  route: MapScreenProps["route"],
  fallbackName: string,
  language: string,
) => {
  const rawCountry = route?.params?.country;
  const country: CountryData | undefined = rawCountry
    ? {
        name: getLocalizedCountryName(rawCountry, language) ?? fallbackName,
        capital: rawCountry.capital,
        region: rawCountry.region,
        flagPath: rawCountry.flagPath,
        lat: rawCountry.lat,
        lng: rawCountry.lng,
      }
    : undefined;
  const latitude = route?.params?.latitude ?? country?.lat ?? 51.9194;
  const longitude = route?.params?.longitude ?? country?.lng ?? 19.1451;
  const countryName = route?.params?.countryName ?? country?.name ?? fallbackName;

  return {
    country,
    latitude,
    longitude,
    countryName,
  };
};

const CountryInfoCard = ({
  country,
  countryName,
  isVisible,
  onClose,
  theme,
  progress,
  windowWidth,
  insetLeft,
  insetRight,
}: {
  country?: CountryData;
  countryName: string;
  isVisible: boolean;
  onClose: () => void;
  theme: ThemeContextType["theme"];
  progress: SharedValue<number>;
  windowWidth: number;
  insetLeft: number;
  insetRight: number;
}) => {
  const { t } = useTranslation();
  // The app-level nav bar floats over the bottom edge; lift the card above it.
  const navBarInset = useNavBarInset();
  const slideStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * CARD_SLIDE_DISTANCE }],
  }));
  // Cap the card width on wide screens and keep it centered.
  const availableWidth = windowWidth - insetLeft - insetRight;
  const cardWidth = Math.min(availableWidth, commonTokens.layout.maxContentWidth);

  if (!isVisible) return null;

  const meta = [country?.capital, country?.region].filter(Boolean);

  return (
    <Animated.View
      testID="map-info-card"
      style={[
        styles.infoCard,
        {
          shadowColor: theme.colors.shadow,
          width: cardWidth,
          bottom: navBarInset,
          left: insetLeft + (availableWidth - cardWidth) / 2,
          right: undefined,
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
        },
        slideStyle,
      ]}
    >
      <TouchableOpacity
        style={styles.infoCardClose}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t("a11yCloseCountryInfo")}
      >
        <MaterialCommunityIcons name="close" size={20} color={theme.colors.text} />
      </TouchableOpacity>

      <View testID="map-info-card-content" style={styles.infoCardContent}>
        {country?.flagPath ? (
          <Image source={FLAG_ASSETS[country.flagPath]} style={styles.infoCardFlag} />
        ) : null}

        <View style={styles.infoCardText}>
          <Text style={[styles.infoCardName, { color: theme.colors.text }]}>{countryName}</Text>
          {meta.length > 0 ? (
            <Text style={[styles.infoCardMeta, { color: theme.colors.textSubtle }]}>
              {meta.join(" · ")}
            </Text>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
};

const FAB = ({
  icon,
  onPress,
  label,
  theme,
}: {
  icon: string;
  onPress: () => void;
  label: string;
  theme: ThemeContextType["theme"];
}) => {
  const handlePress = () => {
    void triggerLightHaptic();
    onPress();
  };

  return (
    <TouchableOpacity
      style={[
        styles.fab,
        {
          shadowColor: theme.colors.shadow,
          backgroundColor: theme.colors.primaryFill,
          borderColor: theme.colors.border,
        },
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <MaterialCommunityIcons name={icon} size={24} color={theme.colors.onFill} />
    </TouchableOpacity>
  );
};

const TopBar = ({
  title,
  onBackPress,
  theme,
  insets,
}: {
  title: string;
  onBackPress: () => void;
  theme: ThemeContextType["theme"];
  insets: EdgeInsets;
}) => {
  const { t } = useTranslation();
  return (
    <View
      style={[
        styles.topBar,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          paddingTop: insets.top || 12,
        },
      ]}
    >
      <TouchableOpacity
        onPress={onBackPress}
        accessibilityRole="button"
        accessibilityLabel={t("a11yGoBack")}
        activeOpacity={0.7}
        style={styles.topBarButton}
      >
        <MaterialCommunityIcons name="arrow-left" size={24} color={theme.colors.text} />
      </TouchableOpacity>
      <Text accessibilityRole="header" style={[styles.topBarTitle, { color: theme.colors.text }]}>
        {title}
      </Text>
      <View style={styles.topBarSpacer} />
    </View>
  );
};

const MapScreen: React.FC<MapScreenProps> = ({ route, navigation }) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight;
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const { country, latitude, longitude, countryName } = getInitialRouteData(
    route,
    t("worldMap"),
    i18n.language,
  );

  const initialRegion = useMemo(
    () => ({
      latitude,
      longitude,
      latitudeDelta: country ? 14 : 30,
      longitudeDelta: country ? 14 : 30,
    }),
    [country, latitude, longitude],
  );

  const regionRef = useRef(initialRegion);
  const [selectedMarker, setSelectedMarker] = useState<CountryData | null>(null);
  const { reduced } = useMotion();
  const active = useScreenActive();
  // 0 = card hidden, 1 = card shown. One shared value drives the one card.
  const progress = useSharedValue(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closing = useRef(false);
  const selectedRef = useRef(false);
  selectedRef.current = selectedMarker !== null;
  const pinColor = getRegionGradient(theme, country?.region)[1];
  // Android snapshots a custom marker view once tracking stops, so keep it on
  // until the pin has laid out and again whenever its colour changes.
  const [trackPin, setTrackPin] = useState(true);
  useEffect(() => {
    setTrackPin(true);
    // onLayout only fires on mount, so stop tracking again after a short settle.
    const timer = setTimeout(() => setTrackPin(false), PIN_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [pinColor]);

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  // Stop everything when the screen blurs, the app backgrounds or the screen unmounts.
  useEffect(() => {
    if (active) return;
    clearHideTimer();
    cancelAnimation(progress);
    if (closing.current) {
      closing.current = false;
      setSelectedMarker(null);
      progress.value = 0;
    } else {
      progress.value = selectedRef.current ? 1 : 0;
    }
  }, [active, clearHideTimer, progress]);

  useEffect(
    () => () => {
      clearHideTimer();
      cancelAnimation(progress);
    },
    [clearHideTimer, progress],
  );

  const animateToRegion = useCallback(
    (nextRegion: Region, duration: number = ZOOM_MS) => {
      regionRef.current = nextRegion;
      mapRef.current?.animateToRegion(nextRegion, reduced ? 0 : duration);
    },
    [reduced],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const currentRegion = regionRef.current;
      animateToRegion({
        ...currentRegion,
        latitudeDelta: Math.min(Math.max(currentRegion.latitudeDelta * factor, 2), 80),
        longitudeDelta: Math.min(Math.max(currentRegion.longitudeDelta * factor, 2), 80),
      });
    },
    [animateToRegion],
  );

  const handleZoomIn = useCallback(() => zoomBy(0.62), [zoomBy]);
  const handleZoomOut = useCallback(() => zoomBy(1.38), [zoomBy]);

  const handleResetMap = useCallback(() => {
    animateToRegion(initialRegion);
  }, [animateToRegion, initialRegion]);

  const showInfoCard = useCallback(
    (markerCountry: CountryData) => {
      clearHideTimer();
      closing.current = false;
      setSelectedMarker(markerCountry);
      progress.value = reduced ? 1 : withSpring(1, motion.spring.soft);
    },
    [clearHideTimer, progress, reduced],
  );

  const hideInfoCard = useCallback(() => {
    clearHideTimer();
    if (reduced) {
      progress.value = 0;
      setSelectedMarker(null);
      return;
    }
    closing.current = true;
    progress.value = withTiming(0, { duration: motion.duration.micro });
    // Unmount once the slide-out has finished.
    hideTimer.current = setTimeout(() => {
      hideTimer.current = null;
      closing.current = false;
      setSelectedMarker(null);
    }, motion.duration.micro);
  }, [clearHideTimer, progress, reduced]);

  const handleMarkerPress = useCallback(() => {
    if (!country) return;
    showInfoCard(country);
    animateToRegion({ ...regionRef.current, latitude, longitude }, FLY_TO_MS);
  }, [country, latitude, longitude, showInfoCard, animateToRegion]);

  const handleBackPress = useCallback(() => {
    navigation?.goBack();
  }, [navigation]);

  return (
    <View style={styles.container}>
      <ScreenBackground gradient="map" />
      <MapView
        ref={mapRef}
        style={styles.mapView}
        customMapStyle={theme.isDarkMode && Platform.OS === "android" ? DARK_MAP_STYLE : undefined}
        // iOS only (Apple Maps). Always explicit, so the map does not follow the OS instead.
        userInterfaceStyle={theme.isDarkMode ? "dark" : "light"}
        initialRegion={initialRegion}
        onRegionChangeComplete={(newRegion) => {
          regionRef.current = newRegion;
        }}
      >
        <Marker
          coordinate={{ latitude, longitude }}
          onPress={handleMarkerPress}
          tracksViewChanges={trackPin}
        >
          <View testID="map-pin" style={styles.mapPin} onLayout={() => setTrackPin(false)}>
            <MaterialCommunityIcons
              testID="map-pin-icon"
              name="map-marker"
              size={34}
              color={pinColor}
            />
          </View>
        </Marker>
      </MapView>

      <TopBar title={countryName} onBackPress={handleBackPress} theme={theme} insets={insets} />

      <View
        testID="map-fab-container"
        style={[
          styles.fabContainer,
          {
            right: commonTokens.spacing.md + insets.right,
            bottom: insets.bottom + (isLandscape ? commonTokens.spacing.lg : 100),
          },
        ]}
      >
        <FAB icon="plus" onPress={handleZoomIn} label={t("zoomIn")} theme={theme} />
        <FAB icon="minus" onPress={handleZoomOut} label={t("zoomOut")} theme={theme} />
        <FAB icon="crosshairs-gps" onPress={handleResetMap} label={t("resetMap")} theme={theme} />
      </View>

      <CountryInfoCard
        country={selectedMarker || country}
        countryName={selectedMarker ? selectedMarker.name : countryName}
        isVisible={selectedMarker !== null}
        onClose={hideInfoCard}
        theme={theme}
        progress={progress}
        windowWidth={windowWidth}
        insetLeft={insets.left}
        insetRight={insets.right}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapView: {
    flex: 1,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    zIndex: 10,
    borderBottomWidth: 1,
  },
  topBarButton: {
    minWidth: commonTokens.touchTarget.minimum,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: commonTokens.typography.displayMd.fontFamily,
    marginLeft: 12,
  },
  topBarSpacer: {
    width: commonTokens.touchTarget.minimum,
  },
  fabContainer: {
    position: "absolute",
    gap: 12,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
  },
  mapPin: {
    alignItems: "center",
    justifyContent: "center",
  },
  infoCard: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: CARD_PADDING,
    paddingTop: 20,
    borderTopWidth: 1,
    zIndex: 20,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  infoCardClose: {
    position: "absolute",
    top: CARD_CLOSE_OFFSET,
    right: CARD_CLOSE_OFFSET,
    minWidth: commonTokens.touchTarget.minimum,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
  },
  infoCardContent: {
    // Keeps the name clear of the close control, which reaches into the card padding.
    paddingRight: CARD_CLOSE_OFFSET + commonTokens.touchTarget.minimum - CARD_PADDING,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  infoCardFlag: {
    width: 56,
    height: 38,
    borderRadius: 6,
  },
  infoCardText: {
    flex: 1,
  },
  infoCardName: {
    fontSize: 18,
    fontFamily: commonTokens.typography.displayMd.fontFamily,
    marginBottom: 4,
  },
  infoCardMeta: {
    fontSize: 13,
    fontFamily: commonTokens.typography.bodyMd.fontFamily,
  },
});

export default MapScreen;
