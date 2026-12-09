import React from "react";
import { Text } from "react-native";
import { ProgressRing } from "../ProgressRing";
import { MODES, renderWithTheme } from "./renderWithTheme";

describe.each(MODES)("ProgressRing (%s)", (mode) => {
  const ring = (progress: number, extra: object = {}) => (
    <ProgressRing
      size={120}
      strokeWidth={12}
      progress={progress}
      accessibilityLabel="Daily goal"
      {...extra}
    />
  );

  it.each([
    [0.4, 40],
    [1.4, 100],
    [-1, 0],
    [NaN, 0],
    [0, 0],
    [1, 100],
  ])("progress %p reports now=%p", async (progress, now) => {
    const { findByRole } = await renderWithTheme(ring(progress), mode);
    const bar = await findByRole("progressbar");
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now });
  });

  it("exposes the label and renders children in the centre", async () => {
    const { findByRole, findByText } = await renderWithTheme(
      ring(0.4, { children: <Text>2/5</Text> }),
      mode,
    );
    expect((await findByRole("progressbar")).props.accessibilityLabel).toBe("Daily goal");
    expect(await findByText("2/5")).toBeTruthy();
  });
});
