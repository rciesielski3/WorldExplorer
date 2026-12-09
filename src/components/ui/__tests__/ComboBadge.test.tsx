import React from "react";
import { StyleSheet } from "react-native";
import {
  cancelAnimation,
  useReducedMotion,
  withSpring,
  useSharedValue,
} from "react-native-reanimated";
import { ComboBadge } from "../ComboBadge";
import { renderWithTheme, MODES } from "./renderWithTheme";
import { over, parse, ratio } from "../../../../tests/contrast";
import { commonTokens } from "../../../../theme/tokens";
import "../../../../i18n";

describe("ComboBadge", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it.each([0, 1, -1, NaN])("is hidden for a combo of %s", async (count) => {
    const screen = await renderWithTheme(<ComboBadge count={count} />);
    expect(screen.queryByTestId("combo-badge")).toBeNull();
  });

  it.each([2, 5])("shows the combo of %s with a matching accessibility label", async (count) => {
    const screen = await renderWithTheme(<ComboBadge count={count} />);
    const badge = screen.getByTestId("combo-badge");
    expect(screen.getByText(`×${count} combo`)).toBeTruthy();
    expect(badge.props.accessibilityLabel).toContain(`×${count} combo`);
  });

  it("keeps a slot of the same minimum height whether or not the badge shows", async () => {
    const hidden = await renderWithTheme(<ComboBadge count={0} />);
    const shown = await renderWithTheme(<ComboBadge count={2} />);
    const slot = (screen: typeof hidden) =>
      StyleSheet.flatten(screen.getByTestId("combo-slot").props.style);
    expect(slot(hidden).minHeight).toBe(commonTokens.combo.slotMinHeight);
    expect(slot(shown).minHeight).toBe(commonTokens.combo.slotMinHeight);
    // A minimum, never a fixed height: large fonts may grow it.
    expect(slot(shown).height).toBeUndefined();
  });

  it("pops in with the pop spring", async () => {
    await renderWithTheme(<ComboBadge count={2} />);
    expect(withSpring).toHaveBeenCalledWith(1, expect.objectContaining({ damping: 10 }));
  });

  it("shows at once without animating under reduced motion", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const screen = await renderWithTheme(<ComboBadge count={3} />);
    expect(screen.getByText("×3 combo")).toBeTruthy();
    expect(withSpring).not.toHaveBeenCalled();
    const shared = (useSharedValue as jest.Mock).mock.results.pop()?.value as { value: number };
    expect(shared.value).toBe(1);
  });

  it.each(MODES)("draws the label at 4.5:1 on its fill (%s theme)", async (mode) => {
    const screen = await renderWithTheme(<ComboBadge count={2} />, mode);
    const badge = StyleSheet.flatten(screen.getByTestId("combo-badge").props.style);
    const label = StyleSheet.flatten(screen.getByText("×2 combo").props.style);
    const fill = parse(badge.backgroundColor as string);
    expect(ratio(over(parse(label.color as string), fill), fill)).toBeGreaterThanOrEqual(4.5);
  });

  it("cancels the pop spring on unmount", async () => {
    const screen = await renderWithTheme(<ComboBadge count={2} />);
    (cancelAnimation as jest.Mock).mockClear();
    screen.unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("does not start a spring while the badge is hidden", async () => {
    await renderWithTheme(<ComboBadge count={1} />);
    expect(withSpring).not.toHaveBeenCalled();
  });
});
