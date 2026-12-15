import React from "react";
import { StyleSheet, useWindowDimensions, type ViewStyle } from "react-native";
import { FACT_TILE_MIN_WIDTH, FactTile } from "../FactTile";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const setFontScale = (fontScale: number) =>
  (useWindowDimensions as jest.Mock).mockReturnValue({
    width: 320,
    height: 800,
    scale: 2,
    fontScale,
  });

describe("FactTile", () => {
  beforeEach(() => setFontScale(1));

  it.each([
    [1.3, FACT_TILE_MIN_WIDTH * 1.3],
    [2, FACT_TILE_MIN_WIDTH * 2],
    [3, FACT_TILE_MIN_WIDTH * 2],
  ])("widens the minimum with large text (font scale %s)", async (fontScale, minWidth) => {
    setFontScale(fontScale);
    const { toJSON } = await renderWithTheme(
      <FactTile icon="bank" label="Capital" value="Berlin" />,
    );
    const root = toJSON() as { props: { style: unknown } };
    expect(StyleSheet.flatten(root.props.style as ViewStyle).minWidth).toBe(minWidth);
    expect(minWidth).toBeLessThanOrEqual(320 - 32);
  });

  it.each(MODES)("fills the tile with the theme's tile gradient (%s)", async (mode) => {
    const { findByTestId } = await renderWithTheme(
      <FactTile icon="bank" label="Capital" value="Berlin" />,
      mode,
    );
    expect((await findByTestId("fact-tile-Capital-gradient")).props.colors).toEqual(
      themeFor(mode).tileGradient,
    );
  });

  it("renders label and value and reads as one element", async () => {
    const { findByTestId, getByText } = await renderWithTheme(
      <FactTile icon="bank" label="Capital" value="Berlin" />,
    );
    expect(getByText("Capital")).toBeTruthy();
    expect(getByText("Berlin")).toBeTruthy();
    expect((await findByTestId("fact-tile-Capital")).props.accessibilityLabel).toBe(
      "Capital: Berlin",
    );
  });

  it("never truncates a long value and has no fixed height", async () => {
    const long = "Catalan, Spanish, French, Portuguese, Occitan, Basque, Galician";
    const { getByText, findByTestId } = await renderWithTheme(
      <FactTile icon="translate" label="Languages" value={long} />,
    );
    const value = getByText(long);
    expect(value.props.numberOfLines).toBeUndefined();
    expect(value.props.allowFontScaling).not.toBe(false);
    const surface = StyleSheet.flatten(
      (await findByTestId("fact-tile-Languages-surface")).props.style,
    );
    expect(surface.height).toBeUndefined();
    expect(surface.maxHeight).toBeUndefined();
  });

  it("sits two per row but wraps to its own row below the minimum width", async () => {
    const { toJSON } = await renderWithTheme(<FactTile icon="cash" label="Currency" value="EUR" />);
    const root = toJSON() as { props: { style: unknown } };
    const cell = StyleSheet.flatten(root.props.style as ViewStyle);
    expect(cell.flexBasis).toBe("45%");
    expect(cell.flexGrow).toBe(1);
    expect(cell.minWidth).toBe(FACT_TILE_MIN_WIDTH);
    // Two tiles plus the gap fit in the narrowest supported width (320 dp minus 2 x 16 padding).
    expect(FACT_TILE_MIN_WIDTH * 2 + 8).toBeLessThanOrEqual(320 - 32);
  });

  it.each(MODES)("draws on the glass surface with theme text colors in %s mode", async (mode) => {
    const theme = themeFor(mode);
    const { findByTestId, getByText } = await renderWithTheme(
      <FactTile icon="bank" label="Capital" value="Berlin" />,
      mode,
    );
    const surface = StyleSheet.flatten(
      (await findByTestId("fact-tile-Capital-surface")).props.style,
    );
    expect(surface.backgroundColor).toBe(theme.colors.surfaceGlass);
    expect(StyleSheet.flatten(getByText("Capital").props.style).color).toBe(
      theme.colors.textSubtle,
    );
    expect(StyleSheet.flatten(getByText("Berlin").props.style).color).toBe(theme.colors.text);
  });

  it("keeps a very long value and a long label complete and wrapping", async () => {
    const value = Array.from({ length: 40 }, (_, i) => `Language${i}`).join(", ");
    const label = "A rather long localized label that must wrap";
    const { getByText } = await renderWithTheme(
      <FactTile icon="translate" label={label} value={value} />,
    );
    for (const node of [getByText(value), getByText(label)]) {
      expect(node.props.numberOfLines).toBeUndefined();
      expect(node.props.ellipsizeMode).toBeUndefined();
    }
    // The label shrinks next to its icon so it wraps instead of pushing the tile wider.
    expect(StyleSheet.flatten(getByText(label).props.style).flexShrink).toBe(1);
  });

  it("uses the label as the testID and the accessible name of each tile", async () => {
    const { findByTestId } = await renderWithTheme(
      <>
        <FactTile icon="cash" label="Currency" value="EUR, USD" />
        <FactTile icon="bank" label="Capital" value="Berlin" />
      </>,
    );
    expect((await findByTestId("fact-tile-Currency")).props.accessibilityLabel).toBe(
      "Currency: EUR, USD",
    );
    expect((await findByTestId("fact-tile-Capital")).props.accessibilityLabel).toBe(
      "Capital: Berlin",
    );
  });
});
