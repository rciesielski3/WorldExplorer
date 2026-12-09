import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Skeleton } from "../Skeleton";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";

const reduced = useReducedMotion as jest.Mock;
// The skeleton is deliberately hidden from the accessibility tree.
const HIDDEN = { includeHiddenElements: true };

describe.each(MODES)("Skeleton (%s)", (mode) => {
  afterEach(() => reduced.mockReturnValue(false));

  it("has no shimmer layer (no animated style) when motion is reduced", async () => {
    reduced.mockReturnValue(true);
    const { findByTestId, queryByTestId } = await renderWithTheme(<Skeleton height={56} />, mode);
    expect(await findByTestId("skeleton", HIDDEN)).toBeTruthy();
    expect(queryByTestId("skeleton-shimmer", HIDDEN)).toBeNull();
  });

  it("renders the shimmer layer when motion is allowed", async () => {
    reduced.mockReturnValue(false);
    const { findByTestId } = await renderWithTheme(<Skeleton height={56} />, mode);
    expect(await findByTestId("skeleton-shimmer", HIDDEN)).toBeTruthy();
  });

  it("applies size, radius and the theme fill, and hides from the a11y tree", async () => {
    reduced.mockReturnValue(true);
    const { findByTestId } = await renderWithTheme(
      <Skeleton height={20} width="60%" radius={4} />,
      mode,
    );
    const el = await findByTestId("skeleton", HIDDEN);
    const style = StyleSheet.flatten(el.props.style);
    expect(style).toMatchObject({
      height: 20,
      width: "60%",
      borderRadius: 4,
      backgroundColor: themeFor(mode).colors.surfaceVariant,
    });
    expect(el.props.importantForAccessibility).toBe("no-hide-descendants");
  });

  it("defaults to full width and a token radius", async () => {
    reduced.mockReturnValue(true);
    const { findByTestId } = await renderWithTheme(<Skeleton height={10} />, mode);
    const style = StyleSheet.flatten((await findByTestId("skeleton", HIDDEN)).props.style);
    expect(style.width).toBe("100%");
    expect(style.borderRadius).toBeGreaterThan(0);
  });

  it("keeps the measured width when motion flips from reduced to allowed after layout", async () => {
    reduced.mockReturnValue(true);
    const { findByTestId, rerenderUi } = await renderWithTheme(<Skeleton height={56} />, mode);
    fireEvent(await findByTestId("skeleton", HIDDEN), "layout", {
      nativeEvent: { layout: { width: 200, height: 56, x: 0, y: 0 } },
    });
    reduced.mockReturnValue(false);
    rerenderUi(<Skeleton height={56} />);
    const band = await findByTestId("skeleton-shimmer", HIDDEN);
    expect(StyleSheet.flatten(band.props.style).width).toBe(120);
  });
});
