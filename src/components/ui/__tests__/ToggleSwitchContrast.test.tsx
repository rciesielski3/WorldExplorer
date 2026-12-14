import React from "react";
import { StyleSheet, ViewStyle } from "react-native";
import { render } from "@testing-library/react-native";
import { ToggleSwitch } from "../ToggleSwitch";
import { THEMES, over, parse, ratio } from "../../../../tests/contrast";
import { withTheme } from "../../../../tests/renderWithTheme";

// WCAG 1.4.11: the switch must be distinguishable from the card it sits on, and
// the thumb from the track, in both states and both themes.
describe.each(THEMES)("ToggleSwitch non-text contrast (%s theme)", (_name, theme) => {
  const colors = theme.colors;
  const card = over(parse(colors.surfaceGlass), parse(colors.background));

  const draw = (value: boolean) => {
    const view = render(
      withTheme(theme, <ToggleSwitch value={value} onToggle={() => undefined} testID="sw" />),
    );
    const bg = (id: string) =>
      (StyleSheet.flatten(view.getByTestId(id).props.style) as ViewStyle).backgroundColor as string;
    return {
      track: parse(bg("sw")),
      thumb: parse(bg("sw-thumb")),
      icon: parse(view.getByTestId("sw-icon").props.color as string),
    };
  };

  it.each([true, false])("track stands out from the card (value=%s)", (value) => {
    expect(ratio(draw(value).track, card)).toBeGreaterThanOrEqual(3);
  });

  it("off track also stands out from a solid card", () => {
    const solid = over(parse(colors.card), parse(colors.background));
    expect(ratio(draw(false).track, solid)).toBeGreaterThanOrEqual(3);
  });

  it.each([true, false])("thumb stands out from the track (value=%s)", (value) => {
    const { thumb, track } = draw(value);
    expect(ratio(thumb, track)).toBeGreaterThanOrEqual(3);
  });

  it.each([true, false])("icon stands out from the thumb (value=%s)", (value) => {
    const { icon, thumb } = draw(value);
    expect(ratio(icon, thumb)).toBeGreaterThanOrEqual(3);
  });
});
