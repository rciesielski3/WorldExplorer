import React from "react";
import { I18nManager, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { useThemeFade } from "../../../hooks/useThemeFade";
import { commonTokens, motion } from "../../../theme/tokens";
import { triggerLightHaptic } from "../../../utils/haptics";
import { NavBarIcon } from "./NavBarIcon";

interface NavItem {
  name: string;
  icon: string;
  /** Localized label, used as the accessibility label of the tab. */
  label?: string;
}

interface FloatingNavBarProps {
  currentRoute: string;
  onNavigate: (routeName: string) => void;
  items: NavItem[];
  testID?: string;
}

export function FloatingNavBar({
  currentRoute,
  onNavigate,
  items,
  testID = "floating-nav-bar",
}: FloatingNavBarProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const colors = theme.colors;
  const { reduced } = useMotion();
  const [innerWidth, setInnerWidth] = React.useState(0);
  const pillX = useSharedValue(0);
  const hasLaidOut = React.useRef(false);

  const activeIndex = items.findIndex((item) => item.name === currentRoute);
  const itemWidth = items.length > 0 ? innerWidth / items.length : 0;

  // The pill slides to the selected item; with reduced motion it jumps.
  React.useEffect(() => {
    if (activeIndex < 0 || itemWidth === 0) return;
    // In RTL (a right-to-left device language) the row is mirrored and `left: 0`
    // anchors the pill at the right, but translateX is not mirrored.
    const target = (I18nManager.isRTL ? -1 : 1) * activeIndex * itemWidth;
    // First placement (including a remount) snaps; only later changes slide.
    pillX.value = reduced || !hasLaidOut.current ? target : withSpring(target, motion.spring.soft);
    hasLaidOut.current = true;
  }, [activeIndex, itemWidth, reduced, pillX]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pillX.value }] }));

  const handlePress = (name: string) => {
    if (name !== currentRoute) void triggerLightHaptic();
    onNavigate(name);
  };

  // No dedicated "surfaceOverlay" design token exists yet (see theme/tokens.ts).
  // Named constant (not an inline literal) applies a 95% opacity hex suffix
  // (0xF2 = 242/255 ≈ 95%) to the surface token for the translucent nav bar.
  const navBarBackgroundColor = `${colors.surface}F2`;
  // On a theme change the previous color stays on top and fades out (D6).
  const { from: previousBackground, fadeStyle: backgroundFadeStyle } = useThemeFade(
    navBarBackgroundColor,
    navBarBackgroundColor,
  );

  // Side offsets clear display cutouts / system bars in landscape. On wide
  // screens the bar is capped to the shared content width and stays centered
  // by growing both offsets equally.
  const sideLeft = commonTokens.spacing.lg + insets.left;
  const sideRight = commonTokens.spacing.lg + insets.right;
  const extra = Math.max(
    0,
    (windowWidth - sideLeft - sideRight - commonTokens.layout.maxContentWidth) / 2,
  );

  return (
    <Animated.View
      testID={testID}
      style={{
        position: "absolute",
        bottom: insets.bottom + commonTokens.navBar.gap,
        left: sideLeft + extra,
        right: sideRight + extra,
        height: commonTokens.navBar.height,
        borderRadius: commonTokens.navBar.height / 2,
        backgroundColor: navBarBackgroundColor,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        zIndex: 1000,
        ...theme.shadows.lg,
      }}
    >
      {previousBackground ? (
        <Animated.View
          testID={`${testID}-fade`}
          pointerEvents="none"
          style={[
            {
              ...StyleSheet.absoluteFillObject,
              borderRadius: commonTokens.navBar.height / 2,
              backgroundColor: previousBackground,
            },
            backgroundFadeStyle,
          ]}
        />
      ) : null}
      <View
        accessibilityRole="tablist"
        onLayout={(e) => setInnerWidth(e.nativeEvent.layout.width)}
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "stretch",
        }}
      >
        {/* Always mounted, hidden until measured: a view mounted after the shared
            value was set can keep its initial position. */}
        <Animated.View
          testID={`${testID}-pill`}
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[
            {
              position: "absolute",
              top: commonTokens.spacing.xs,
              bottom: commonTokens.spacing.xs,
              left: 0,
              width: itemWidth,
              opacity: activeIndex >= 0 && itemWidth > 0 ? 1 : 0,
              borderRadius: (commonTokens.navBar.height - commonTokens.spacing.sm) / 2,
              backgroundColor: colors.primaryLight,
            },
            pillStyle,
          ]}
        />
        {items.map((item) => (
          <NavBarIcon
            key={item.name}
            name={item.icon}
            isActive={currentRoute === item.name}
            onPress={() => handlePress(item.name)}
            color={colors.buttonStrong}
            accessibilityLabel={item.label ?? item.name}
            testID={`${testID}-item-${item.name}`}
          />
        ))}
      </View>
    </Animated.View>
  );
}
