import { useContext } from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { commonTokens } from "../theme/tokens";

/**
 * Space a screen must reserve at its bottom so content clears the floating
 * nav bar: bar height + gap + bottom safe-area inset. Uses the context (not
 * useSafeAreaInsets) so a missing provider falls back to zero. A screen that
 * hides the bar passes `barHidden` and keeps only the safe-area inset.
 */
export function useNavBarInset(barHidden = false): number {
  const insets = useContext(SafeAreaInsetsContext);
  const bar = barHidden ? 0 : commonTokens.navBar.height + commonTokens.navBar.gap;
  return bar + (insets?.bottom ?? 0);
}
