import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { StyleSheet, useWindowDimensions } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import MapScreen from "../MapScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { commonTokens, darkTheme, lightTheme } from "../../theme/tokens";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import i18n from "../../i18n";
import { parse, ratio } from "../../tests/contrast";

jest.mock("react-native-maps", () => {
  const React = require("react");
  const { View, Pressable } = require("react-native");
  const MapView = React.forwardRef(
    (props: { children?: React.ReactNode }, ref: React.Ref<unknown>) => {
      React.useImperativeHandle(ref, () => ({ animateToRegion: jest.fn() }));
      return <View>{props.children}</View>;
    },
  );
  return {
    __esModule: true,
    default: MapView,
    Marker: ({ onPress, children }: { onPress?: () => void; children?: React.ReactNode }) => (
      <Pressable testID="map-marker" onPress={onPress}>
        {children}
      </Pressable>
    ),
    Callout: View,
  };
});

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockUseWindowDimensions = useWindowDimensions as jest.Mock;

const setWindow = (width: number, height: number) =>
  mockUseWindowDimensions.mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale: 1,
  });

const NO_INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

const makeElement = (insets = NO_INSETS) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 400, height: 800 }, insets }}>
    <ThemeProvider>
      <MapScreen
        navigation={{ goBack: jest.fn() } as never}
        route={
          {
            key: "map",
            name: "Map",
            params: {
              latitude: 10,
              longitude: 20,
              countryName: "Testland",
              country: { name: "Testland", capital: "Testville", lat: 10, lng: 20 },
            },
          } as never
        }
      />
    </ThemeProvider>
  </SafeAreaProvider>
);

describe("MapScreen responsive layout", () => {
  it("recomputes layout when window dimensions change", async () => {
    setWindow(400, 800);
    const { findByTestId, rerender } = render(makeElement());

    const portraitFab = StyleSheet.flatten((await findByTestId("map-fab-container")).props.style);
    expect(portraitFab.bottom).toBe(100);

    setWindow(800, 400);
    rerender(makeElement());

    const landscapeFab = StyleSheet.flatten((await findByTestId("map-fab-container")).props.style);
    expect(landscapeFab.bottom).toBe(commonTokens.spacing.lg);
  });

  it("centers and caps the info card on wide screens", async () => {
    setWindow(1000, 600);
    const { findByTestId } = render(makeElement());

    fireEvent.press(await findByTestId("map-marker"));
    await act(async () => {});

    const card = StyleSheet.flatten((await findByTestId("map-info-card")).props.style);
    const max = commonTokens.layout.maxContentWidth;
    expect(card.width).toBe(max);
    expect(card.left).toBe((1000 - max) / 2);
  });

  it("lets the info card fill narrow screens", async () => {
    setWindow(400, 800);
    const { findByTestId } = render(makeElement());

    fireEvent.press(await findByTestId("map-marker"));
    await act(async () => {});

    const card = StyleSheet.flatten((await findByTestId("map-info-card")).props.style);
    expect(card.width).toBe(400);
    expect(card.left).toBe(0);
  });

  it("keeps the info card and FAB clear of horizontal insets in landscape", async () => {
    setWindow(800, 400);
    const { findByTestId } = render(makeElement({ top: 0, left: 48, right: 32, bottom: 0 }));

    fireEvent.press(await findByTestId("map-marker"));
    await act(async () => {});

    const card = StyleSheet.flatten((await findByTestId("map-info-card")).props.style);
    // Available width 800 - 48 - 32 = 720, exactly the cap, so it sits at the left inset.
    expect(card.width).toBe(720);
    expect(card.left).toBe(48);

    const fab = StyleSheet.flatten((await findByTestId("map-fab-container")).props.style);
    expect(fab.right).toBe(commonTokens.spacing.md + 32);
  });

  it("lifts the info card above the nav bar by bar height, gap and bottom inset", async () => {
    setWindow(400, 800);
    const { findByTestId } = render(makeElement({ top: 0, left: 0, right: 0, bottom: 34 }));

    fireEvent.press(await findByTestId("map-marker"));
    await act(async () => {});

    const card = StyleSheet.flatten((await findByTestId("map-info-card")).props.style);
    expect(card.bottom).toBe(commonTokens.navBar.height + commonTokens.navBar.gap + 34);
  });
});

describe.each([
  ["light", lightTheme],
  ["dark", darkTheme],
])("MapScreen zoom buttons (%s)", (mode, theme) => {
  afterEach(() => AsyncStorage.removeItem("app_theme_preference"));

  it("draws the icon at 4.5:1 on the accent fill", async () => {
    await AsyncStorage.setItem("app_theme_preference", mode);
    setWindow(400, 800);
    const { findByLabelText } = render(makeElement());
    const button = await findByLabelText(i18n.t("zoomIn"));
    const fill = StyleSheet.flatten(button.props.style).backgroundColor as string;
    const icon = button.findByType(MaterialCommunityIcons);

    expect(fill).toBe(theme.colors.primaryFill);
    expect(ratio(parse(icon.props.color), parse(fill))).toBeGreaterThanOrEqual(4.5);
  });
});
