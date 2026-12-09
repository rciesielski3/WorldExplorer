import React from "react";
import { Text } from "react-native";
import { act, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PreferencesProvider, usePreferences } from "../PreferencesContext";
import * as Haptics from "expo-haptics";
import { triggerLightHaptic } from "../../utils/haptics";

type Prefs = ReturnType<typeof usePreferences>;

function Probe({ onValue }: { onValue: (p: Prefs) => void }) {
  const prefs = usePreferences();
  onValue(prefs);
  return <Text>{prefs.isLoaded ? "loaded" : "loading"}</Text>;
}

async function mountProvider() {
  let latest: Prefs | undefined;
  const utils = render(
    <PreferencesProvider>
      <Probe onValue={(p) => (latest = p)} />
    </PreferencesProvider>,
  );
  await waitFor(() => expect(latest?.isLoaded).toBe(true));
  return { ...utils, get: () => latest as Prefs };
}

describe("PreferencesContext", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it("defaults to reduceMotion=false and hapticsEnabled=true on empty storage", async () => {
    const { get } = await mountProvider();
    expect(get().reduceMotion).toBe(false);
    expect(get().hapticsEnabled).toBe(true);
  });

  it.each(["not-json", "yes", '"true"', "1"])(
    "falls back to defaults for invalid stored value %p",
    async (bad) => {
      await AsyncStorage.setItem("pref_reduce_motion", bad);
      await AsyncStorage.setItem("pref_haptics", bad);
      const { get } = await mountProvider();
      expect(get().reduceMotion).toBe(false);
      expect(get().hapticsEnabled).toBe(true);
    },
  );

  it("reads valid stored values", async () => {
    await AsyncStorage.setItem("pref_reduce_motion", "true");
    await AsyncStorage.setItem("pref_haptics", "false");
    const { get } = await mountProvider();
    expect(get().reduceMotion).toBe(true);
    expect(get().hapticsEnabled).toBe(false);
  });

  it("setReduceMotion persists and survives remount", async () => {
    const first = await mountProvider();
    await act(async () => {
      await first.get().setReduceMotion(true);
    });
    expect(first.get().reduceMotion).toBe(true);
    expect(await AsyncStorage.getItem("pref_reduce_motion")).toBe("true");
    first.unmount();

    const second = await mountProvider();
    expect(second.get().reduceMotion).toBe(true);
  });

  it("setHapticsEnabled(false) persists and silences haptic helpers", async () => {
    const { get } = await mountProvider();
    await act(async () => {
      await get().setHapticsEnabled(false);
    });
    expect(await AsyncStorage.getItem("pref_haptics")).toBe("false");
    await triggerLightHaptic();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it("returns defaults outside a provider", () => {
    let latest: Prefs | undefined;
    render(<Probe onValue={(p) => (latest = p)} />);
    expect(latest?.reduceMotion).toBe(false);
    expect(latest?.hapticsEnabled).toBe(true);
  });
});
