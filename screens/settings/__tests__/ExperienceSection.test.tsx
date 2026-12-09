import React from "react";
import { act, fireEvent } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ExperienceSection } from "../ExperienceSection";
import { useMotion } from "../../../hooks/useMotion";
import { renderSection } from "./helpers";
import en from "../../../locales/en.json";
import * as haptics from "../../../utils/haptics";

const MotionProbe = () => {
  const { reduced } = useMotion();
  return <>{reduced ? null : <MotionOn />}</>;
};
const MotionOn = () => {
  const { Text } = jest.requireActual("react-native");
  return <Text testID="motion-on">on</Text>;
};

const press = async (view: Awaited<ReturnType<typeof renderSection>>, id: string) => {
  await act(async () => {
    fireEvent.press(view.getByTestId(id));
  });
};

describe("ExperienceSection", () => {
  it("shows haptics on and reduce motion off by default, with visible labels", async () => {
    const view = await renderSection(<ExperienceSection />);
    expect(view.getByText(en.hapticFeedback)).toBeTruthy();
    expect(view.getByText(en.reduceMotion)).toBeTruthy();
    expect(view.getByTestId("toggle-haptics").props.accessibilityState.checked).toBe(true);
    expect(view.getByTestId("toggle-reduce-motion").props.accessibilityState.checked).toBe(false);
  });

  it("haptics toggle takes effect immediately and persists", async () => {
    const view = await renderSection(<ExperienceSection />);
    await press(view, "toggle-haptics");
    expect(view.getByTestId("toggle-haptics").props.accessibilityState.checked).toBe(false);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("pref_haptics", "false");
    // The module-level flag that every haptic call checks is flipped at once.
    const impact = jest.requireMock("expo-haptics").impactAsync as jest.Mock | undefined;
    impact?.mockClear?.();
    await haptics.triggerLightHaptic();
    expect(impact?.mock.calls.length ?? 0).toBe(0);
    await press(view, "toggle-haptics");
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith("pref_haptics", "true");
    haptics.setHapticsEnabledFlag(true);
  });

  it("reduce motion toggle takes effect immediately for useMotion and persists", async () => {
    const view = await renderSection(
      <>
        <ExperienceSection />
        <MotionProbe />
      </>,
    );
    expect(view.getByTestId("motion-on")).toBeTruthy();
    await press(view, "toggle-reduce-motion");
    expect(view.getByTestId("toggle-reduce-motion").props.accessibilityState.checked).toBe(true);
    expect(view.queryByTestId("motion-on")).toBeNull();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("pref_reduce_motion", "true");
    await press(view, "toggle-reduce-motion");
    expect(view.getByTestId("motion-on")).toBeTruthy();
  });

  it("loads stored values", async () => {
    await AsyncStorage.setItem("pref_haptics", "false");
    await AsyncStorage.setItem("pref_reduce_motion", "true");
    const { render } = jest.requireActual("@testing-library/react-native");
    const { PreferencesProvider } = jest.requireActual("../../../context/PreferencesContext");
    const { ThemeProvider } = jest.requireActual("../../../context/ThemeContext");
    const view = render(
      <ThemeProvider>
        <PreferencesProvider>
          <ExperienceSection />
        </PreferencesProvider>
      </ThemeProvider>,
    );
    await act(async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
    expect(view.getByTestId("toggle-haptics").props.accessibilityState.checked).toBe(false);
    expect(view.getByTestId("toggle-reduce-motion").props.accessibilityState.checked).toBe(true);
    haptics.setHapticsEnabledFlag(true);
  });

  it("sound toggle flips its own icon", async () => {
    const view = await renderSection(<ExperienceSection />);
    expect(view.getByTestId("toggle-sound-effects-icon").props.name).toBe("volume-high");
    await press(view, "toggle-sound-effects");
    expect(view.getByTestId("toggle-sound-effects-icon").props.name).toBe("volume-off");
  });

  describe("light haptic on toggles (not just the switch's own)", () => {
    let spy: jest.SpyInstance;
    beforeEach(() => {
      spy = jest.spyOn(haptics, "triggerLightHaptic").mockResolvedValue(undefined);
    });
    afterEach(() => spy.mockRestore());

    // ToggleSwitch fires one haptic itself; the section adds the one the old screen had.
    it.each(["toggle-sound-effects", "toggle-haptics"])(
      "%s fires two haptics per press",
      async (id) => {
        const view = await renderSection(<ExperienceSection />);
        spy.mockClear();
        await press(view, id);
        expect(spy).toHaveBeenCalledTimes(2);
      },
    );
  });
});
