import React from "react";
import { StyleSheet, ViewStyle, TextStyle } from "react-native";
import { render } from "@testing-library/react-native";
import { Badge } from "../Badge";
import { Button } from "../Button";
import { THEMES, parse, ratio } from "../../../../tests/contrast";
import { withTheme } from "../../../../tests/renderWithTheme";

type Rendered = ReturnType<ReturnType<typeof render>["getByText"]>;

const colorOf = (node: Rendered) => (StyleSheet.flatten(node.props.style) as TextStyle).color;

/** The background colour of the closest ancestor that paints one. */
const fillOf = (node: Rendered): string => {
  let current = node.parent;
  while (current) {
    const style = StyleSheet.flatten(current.props.style) as ViewStyle | undefined;
    if (style?.backgroundColor) {
      return style.backgroundColor as string;
    }
    current = current.parent;
  }
  throw new Error("No filled ancestor");
};

describe.each(THEMES)("filled components contrast (%s theme)", (_name, theme) => {
  it.each(["primary", "secondary", "success", "error"] as const)(
    "%s badge label meets 4.5:1",
    (variant) => {
      const label = render(withTheme(theme, <Badge label="Level" variant={variant} />)).getByText(
        "Level",
      );

      expect(ratio(parse(colorOf(label) as string), parse(fillOf(label)))).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );

  it("filled button label meets 4.5:1", () => {
    const label = render(
      withTheme(theme, <Button label="Go" onPress={() => undefined} />),
    ).getByText("Go");

    expect(ratio(parse(colorOf(label) as string), parse(fillOf(label)))).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});
