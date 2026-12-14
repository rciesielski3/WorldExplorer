import React from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { within } from "@testing-library/react-native";
import { ContinentPicker } from "../ContinentPicker";
import { THEMES, mapScreenColors, over, parse, ratio } from "../../../../tests/contrast";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";
import "../../../../i18n";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const setWindow = (width: number, fontScale = 1) =>
  (useWindowDimensions as jest.Mock).mockReturnValue({
    width,
    height: 800,
    scale: 2,
    fontScale,
  });

const tilesPerRow = async (width: number, fontScale: number) => {
  setWindow(width, fontScale);
  const view = await renderWithTheme(<ContinentPicker onSelect={jest.fn()} />);
  return view
    .getAllByTestId("continent-row")
    .map((row) => within(row).getAllByRole("button").length);
};

describe("ContinentPicker layout", () => {
  it.each([320, 360, 411, 600, 1024])("splits the five tiles 3 + 2 at %idp", async (width) => {
    expect(await tilesPerRow(width, 1)).toEqual([3, 2]);
  });

  it.each([
    [320, 1.3, [2, 2, 1]],
    [411, 1.3, [3, 2]],
    [320, 2, [1, 1, 1, 1, 1]],
  ])("puts fewer in a row when text is large (%idp at %s)", async (width, fontScale, rows) => {
    expect(await tilesPerRow(width, fontScale)).toEqual(rows);
  });

  it("shares each row equally, with 48dp tiles", async () => {
    setWindow(411);
    const view = await renderWithTheme(<ContinentPicker onSelect={jest.fn()} />);
    for (const tile of view.getAllByRole("button")) {
      const style = StyleSheet.flatten(tile.props.style);
      expect(style.flex).toBe(1);
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
    }
  });
});

describe.each(MODES)("ContinentPicker contrast (%s)", (mode) => {
  const theme = themeFor(mode);
  const { colors } = theme;

  it("keeps the labels at 4.5:1 and the tile outline and icon at 3:1", async () => {
    setWindow(411);
    const view = await renderWithTheme(<ContinentPicker onSelect={jest.fn()} />, mode);
    const tile = view.getByTestId("continent-Europe");
    const box = StyleSheet.flatten(tile.props.style);
    const fill = parse(box.backgroundColor as string);
    const label = StyleSheet.flatten(within(tile).getByText("Europe").props.style);

    expect(fill).toEqual(parse(colors.surface));
    expect(ratio(parse(label.color as string), fill)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(parse(box.borderColor as string), fill)).toBeGreaterThanOrEqual(3);
    expect(ratio(parse(colors.buttonStrong), fill)).toBeGreaterThanOrEqual(3);
  });

  it("keeps the section heading at 4.5:1 on the backdrop", async () => {
    setWindow(411);
    const view = await renderWithTheme(<ContinentPicker onSelect={jest.fn()} />, mode);
    const color = StyleSheet.flatten(view.getByText("Explore by continent").props.style).color;
    const [, tokens] = THEMES.find(([name]) => name === mode)!;
    const backdrops = [...mapScreenColors(tokens), parse(colors.background)];

    for (const backdrop of backdrops) {
      expect(ratio(over(parse(color as string), backdrop), backdrop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
