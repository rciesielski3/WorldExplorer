import { useContext } from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { commonTokens } from "../theme/tokens";

/**
 * Space a screen must reserve at its bottom so content clears the floating
 * nav bar: bar height + gap + bottom safe-area inset. Uses the context (not
 * useSafeAreaInsets) so a missing provider falls back to zero.
 */
export function useNavBarInset(): number {
  const insets = useContext(SafeAreaInsetsContext);
  return commonTokens.navBar.height + commonTokens.navBar.gap + (insets?.bottom ?? 0);
}
