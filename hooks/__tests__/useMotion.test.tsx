import React from "react";
import { renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useReducedMotion, FadeInDown } from "react-native-reanimated";
import { PreferencesProvider } from "../../context/PreferencesContext";
import { useMotion } from "../useMotion";
import { motion } from "../../theme/tokens";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PreferencesProvider>{children}</PreferencesProvider>
);

describe("useMotion", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it("is not reduced by default once preferences have loaded", async () => {
    const { result } = renderHook(() => useMotion(), { wrapper });
    await waitFor(() => expect(result.current.reduced).toBe(false));
  });

  it("is reduced (no entering animation) on the first frame, before preferences load", async () => {
    const { result } = renderHook(() => useMotion(), { wrapper });
    expect(result.current.reduced).toBe(true);
    expect(result.current.entering(1)).toBeUndefined();
    await waitFor(() => expect(result.current.reduced).toBe(false));
  });

  it("is not reduced outside a provider", () => {
    const { result } = renderHook(() => useMotion());
    expect(result.current.reduced).toBe(false);
  });

  it("is reduced when the in-app preference is on", async () => {
    await AsyncStorage.setItem("pref_reduce_motion", "true");
    const { result } = renderHook(() => useMotion(), { wrapper });
    await waitFor(() => expect(result.current.reduced).toBe(true));
  });

  it("is reduced when the OS Reduce Motion setting is on", () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const { result } = renderHook(() => useMotion(), { wrapper });
    expect(result.current.reduced).toBe(true);
  });

  it("entering() is undefined when reduced", () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const { result } = renderHook(() => useMotion(), { wrapper });
    expect(result.current.entering()).toBeUndefined();
    expect(result.current.entering(3)).toBeUndefined();
  });

  it("caps the stagger delay at stagger.max * stagger.step", async () => {
    const { result } = renderHook(() => useMotion(), { wrapper });
    await waitFor(() => expect(result.current.reduced).toBe(false));
    result.current.entering(10);
    const chain = (FadeInDown.delay as jest.Mock).mock.results.at(-1)?.value;
    expect((FadeInDown.delay as jest.Mock).mock.calls.at(-1)?.[0]).toBe(6 * 60);
    expect(chain.duration).toHaveBeenCalledWith(motion.duration.enter);
  });

  it("uses index * step below the cap and 0 when index is omitted", async () => {
    const { result } = renderHook(() => useMotion(), { wrapper });
    await waitFor(() => expect(result.current.reduced).toBe(false));
    result.current.entering(2);
    expect((FadeInDown.delay as jest.Mock).mock.calls.at(-1)?.[0]).toBe(120);
    result.current.entering();
    expect((FadeInDown.delay as jest.Mock).mock.calls.at(-1)?.[0]).toBe(0);
  });
});
