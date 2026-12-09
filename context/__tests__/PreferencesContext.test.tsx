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

  it("a setter called before the load finishes is not overwritten by the stale stored value", async () => {
    await AsyncStorage.setItem("pref_reduce_motion", "false");
    await AsyncStorage.setItem("pref_haptics", "true");
    let latest: Prefs | undefined;
    render(
      <PreferencesProvider>
        <Probe onValue={(p) => (latest = p)} />
      </PreferencesProvider>,
    );
    // Provider has rendered but the async load has not been flushed yet.
    expect(latest?.isLoaded).toBe(false);
    await act(async () => {
      await latest!.setReduceMotion(true);
      await latest!.setHapticsEnabled(false);
    });
    await waitFor(() => expect(latest?.isLoaded).toBe(true));
    expect(latest?.reduceMotion).toBe(true);
    expect(latest?.hapticsEnabled).toBe(false);
    expect(await AsyncStorage.getItem("pref_reduce_motion")).toBe("true");
  });

  it("is not loaded on the first render and loaded afterwards", async () => {
    let latest: Prefs | undefined;
    render(
      <PreferencesProvider>
        <Probe onValue={(p) => (latest = p)} />
      </PreferencesProvider>,
    );
    expect(latest?.isLoaded).toBe(false);
    await waitFor(() => expect(latest?.isLoaded).toBe(true));
  });

  it("returns loaded defaults outside a provider", () => {
    let latest: Prefs | undefined;
    render(<Probe onValue={(p) => (latest = p)} />);
    expect(latest?.isLoaded).toBe(true);
    expect(latest?.reduceMotion).toBe(false);
    expect(latest?.hapticsEnabled).toBe(true);
  });
});
