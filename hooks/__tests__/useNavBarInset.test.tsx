import { PixelRatio } from "react-native";
import { renderHook } from "@testing-library/react-native";
import { useNavBarInset } from "../useNavBarInset";
import { commonTokens } from "../../theme/tokens";
import { WithSafeArea, TEST_SAFE_AREA_METRICS } from "../../tests/safeAreaTestUtils";

describe("useNavBarInset", () => {
  it("adds the bottom safe-area inset to bar height and gap", () => {
    expect(TEST_SAFE_AREA_METRICS.insets.bottom).toBe(34);
    const { result } = renderHook(() => useNavBarInset(), { wrapper: WithSafeArea });
    expect(result.current).toBe(commonTokens.navBar.height + commonTokens.navBar.gap + 34);
    expect(result.current).toBe(106);
  });

  it("keeps only the safe-area inset while the bar is hidden", () => {
    const { result } = renderHook(() => useNavBarInset(true), { wrapper: WithSafeArea });
    expect(result.current).toBe(34);
  });

  it("falls back to zero inset without a provider", () => {
    const { result } = renderHook(() => useNavBarInset());
    expect(result.current).toBe(commonTokens.navBar.height + commonTokens.navBar.gap);
  });

  it("does not scale with the system font scale", () => {
    const spy = jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    try {
      const { result } = renderHook(() => useNavBarInset(), { wrapper: WithSafeArea });
      expect(result.current).toBe(106);
    } finally {
      spy.mockRestore();
    }
  });
});
