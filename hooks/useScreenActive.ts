import { useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { NavigationContext } from "@react-navigation/native";

/**
 * True while the owning screen is focused. Reads NavigationContext directly so
 * it also works (always focused) outside a navigator.
 */
export function useScreenFocused(): boolean {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => navigation?.isFocused() ?? true);

  useEffect(() => {
    if (!navigation) return;
    setFocused(navigation.isFocused());
    const offFocus = navigation.addListener("focus", () => setFocused(true));
    const offBlur = navigation.addListener("blur", () => setFocused(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);

  return focused;
}

/**
 * True while the owning screen is focused and the app is in the foreground.
 * Loops and per-second timers use it to pause.
 */
export function useScreenActive(): boolean {
  const focused = useScreenFocused();
  const [foreground, setForeground] = useState(() => AppState.currentState !== "background");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setForeground(state !== "background"),
    );
    // Catch a change that happened between the first render and subscribing.
    setForeground(AppState.currentState !== "background");
    return () => sub?.remove();
  }, []);

  return focused && foreground;
}
