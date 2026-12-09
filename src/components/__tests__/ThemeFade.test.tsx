import React from "react";
import { StyleSheet, Text } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { cancelAnimation, withTiming } from "react-native-reanimated";
import { ScreenBackground } from "../ScreenBackground";
import { FloatingNavBar } from "../Navigation/FloatingNavBar";
import { ThemeProvider, useTheme } from "../../../context/ThemeContext";
import { darkTheme, lightTheme, motion } from "../../../theme/tokens";

let mockReduced = false;
jest.mock("../../../hooks/useMotion", () => ({
  useMotion: () => ({ reduced: mockReduced, entering: () => undefined }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const Switcher = () => {
  const { setThemePreference } = useTheme();
  return (
    <>
      <Text testID="to-dark" onPress={() => void setThemePreference("dark")}>
        dark
      </Text>
      <Text testID="to-light" onPress={() => void setThemePreference("light")}>
        light
      </Text>
    </>
  );
};

const mount = async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem("app_theme_preference", "light");
  const view = render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <ScreenBackground />
        <FloatingNavBar
          currentRoute="home"
          onNavigate={jest.fn()}
          items={[{ name: "home", icon: "home" }]}
        />
        <Switcher />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return view;
};

const fadeOutCalls = () =>
  (withTiming as jest.Mock).mock.calls.filter(
    ([to, config]) => to === 0 && config?.duration === motion.duration.enter,
  );

const flat = (node: { props: { style?: unknown } }) =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe("theme change fades the backdrop and the nav bar (D6)", () => {
  beforeEach(() => {
    mockReduced = false;
    (withTiming as jest.Mock).mockClear();
    (cancelAnimation as jest.Mock).mockClear();
  });

  it("renders no fade layers and starts no fade on first mount", async () => {
    const view = await mount();
    expect(view.queryByTestId("screen-background-fade", { hidden: true })).toBeNull();
    expect(view.queryByTestId("floating-nav-bar-fade", { hidden: true })).toBeNull();
    expect(fadeOutCalls()).toHaveLength(0);
  });

  it("keeps the old colors on a layer that fades out after the change", async () => {
    const view = await mount();
    await act(async () => {
      fireEvent.press(view.getByTestId("to-dark"));
    });

    const backdropFade = view.getByTestId("screen-background-fade", { hidden: true });
    expect(backdropFade).toBeTruthy();
    const oldGradient = view.getByTestId("screen-background-fade-gradient", { hidden: true });
    expect(oldGradient.props.colors).toEqual([
      lightTheme.backdrop.a,
      lightTheme.colors.background,
      lightTheme.backdrop.b,
    ]);
    expect(view.getByTestId("screen-background-base", { hidden: true }).props.colors).toEqual([
      darkTheme.backdrop.a,
      darkTheme.colors.background,
      darkTheme.backdrop.b,
    ]);

    const navFade = view.getByTestId("floating-nav-bar-fade", { hidden: true });
    expect(flat(navFade).backgroundColor).toBe(`${lightTheme.colors.surface}F2`);
    expect(flat(view.getByTestId("floating-nav-bar")).backgroundColor).toBe(
      `${darkTheme.colors.surface}F2`,
    );

    // One fade-out timing per surface, never longer than the entering duration.
    expect(fadeOutCalls()).toHaveLength(2);
  });

  it("a second change during a fade restarts it from the colors just shown", async () => {
    const view = await mount();
    await act(async () => {
      fireEvent.press(view.getByTestId("to-dark"));
    });
    await act(async () => {
      fireEvent.press(view.getByTestId("to-light"));
    });
    expect(
      view.getByTestId("screen-background-fade-gradient", { hidden: true }).props.colors,
    ).toEqual([darkTheme.backdrop.a, darkTheme.colors.background, darkTheme.backdrop.b]);
    expect(flat(view.getByTestId("floating-nav-bar-fade", { hidden: true })).backgroundColor).toBe(
      `${darkTheme.colors.surface}F2`,
    );
    expect(fadeOutCalls()).toHaveLength(4);
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("does not fade (and leaves no stale layer) when motion is reduced", async () => {
    mockReduced = true;
    const view = await mount();
    await act(async () => {
      fireEvent.press(view.getByTestId("to-dark"));
    });
    expect(view.queryByTestId("screen-background-fade", { hidden: true })).toBeNull();
    expect(view.queryByTestId("floating-nav-bar-fade", { hidden: true })).toBeNull();
    expect(fadeOutCalls()).toHaveLength(0);
    // The new colors still apply at once.
    expect(flat(view.getByTestId("floating-nav-bar")).backgroundColor).toBe(
      `${darkTheme.colors.surface}F2`,
    );
  });

  it("does not touch the fade layers on re-renders without a color change", async () => {
    const view = await mount();
    view.rerender(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider>
          <ScreenBackground />
          <FloatingNavBar
            currentRoute="home"
            onNavigate={jest.fn()}
            items={[{ name: "home", icon: "home" }]}
          />
          <Switcher />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    expect(fadeOutCalls()).toHaveLength(0);
  });
});
