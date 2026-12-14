import React from "react";
import { StyleSheet, TextStyle, ViewStyle } from "react-native";
import { render } from "@testing-library/react-native";
import { ComparisonTable } from "../ComparisonTable";
import { countries } from "../../../../utils/countries";
import { THEMES, over, parse, ratio, type Rgba } from "../../../../tests/contrast";
import { withTheme } from "../../../../tests/renderWithTheme";
import "../../../../i18n";

type Node = ReturnType<ReturnType<typeof render>["getByText"]>;

/** Every fill behind `node`, composited over the screen background. */
const fillBehind = (node: Node, background: string): Rgba => {
  const fills: string[] = [];
  for (let current = node.parent; current; current = current.parent) {
    const style = StyleSheet.flatten(current.props.style) as ViewStyle | undefined;
    const fill = style?.backgroundColor as string | undefined;
    // The composite and host instances both carry the style; count it once.
    if (fill && fill !== "transparent" && typeof current.type === "string") fills.push(fill);
  }
  return fills.reverse().reduce((below, fill) => over(parse(fill), below), parse(background));
};

describe.each(THEMES)("ComparisonTable contrast (%s theme)", (_name, theme) => {
  it("keeps every name, label and value at 4.5:1, striped rows included", () => {
    const compared = ["PL", "BR"].map((code) => countries.find((c) => c.code === code)!);
    const view = render(withTheme(theme, <ComparisonTable countries={compared} />));
    const texts = view
      .UNSAFE_getAllByType("Text" as never)
      .filter((node) => typeof node.props.children === "string");

    // Two names, five statistic labels and their ten values.
    expect(texts).toHaveLength(17);
    for (const text of texts) {
      const fill = fillBehind(text as Node, theme.colors.background);
      const color = (StyleSheet.flatten(text.props.style) as TextStyle).color as string;
      expect(ratio(over(parse(color), fill), fill)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
