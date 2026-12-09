import React from "react";
import { Text, StyleSheet, ViewStyle } from "react-native";
import { Card } from "../Card";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";

describe.each(MODES)("Card variant (%s)", (mode) => {
  it("solid (default) uses the surface fill and a shadow, without a border", async () => {
    const { findByTestId } = await renderWithTheme(
      <Card>
        <Text>content</Text>
      </Card>,
      mode,
    );
    const colors = themeFor(mode).colors;
    const styles = collectStyles(await findByTestId("card-surface"));
    expect(styles.backgroundColor).toBe(colors.surface);
    expect(styles.elevation).toBeGreaterThan(0);
    expect(styles.borderWidth).toBeUndefined();
  });

  it("glass uses the translucent surface token and a hairline border, without a shadow", async () => {
    const { findByTestId } = await renderWithTheme(
      <Card variant="glass">
        <Text>content</Text>
      </Card>,
      mode,
    );
    const colors = themeFor(mode).colors;
    const styles = collectStyles(await findByTestId("card-surface"));
    expect(styles.backgroundColor).toBe(colors.surfaceGlass);
    expect(styles.backgroundColor).not.toBe(colors.surface);
    expect(styles.borderWidth).toBe(1);
    expect(styles.borderColor).toBe(colors.border);
    expect(styles.elevation).toBeUndefined();
  });
});

function collectStyles(el: { props: { style?: unknown } }) {
  return StyleSheet.flatten(el.props.style as ViewStyle) ?? {};
}
