import React from "react";
import { fireEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SegmentedControl } from "../SegmentedControl";
import { MODES, renderWithTheme } from "./renderWithTheme";

type Key = "auto" | "light" | "dark";
const options: { key: Key; label: string }[] = [
  { key: "auto", label: "Auto" },
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
];

describe.each(MODES)("SegmentedControl (%s)", (mode) => {
  const setup = (value: Key, onChange = jest.fn()) =>
    renderWithTheme(
      <SegmentedControl<Key>
        options={options}
        value={value}
        onChange={onChange}
        accessibilityLabel="Theme"
      />,
      mode,
    );

  it("fires onChange once per tap with the tapped key", async () => {
    const onChange = jest.fn();
    const { findByText } = await setup("light", onChange);
    fireEvent.press(await findByText("Dark"));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("dark");
  });

  it("does not fire onChange for the active key", async () => {
    const onChange = jest.fn();
    const { findByText } = await setup("light", onChange);
    fireEvent.press(await findByText("Light"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("exposes a labelled radiogroup with the active segment selected", async () => {
    const { findByLabelText, findAllByRole } = await setup("auto");
    expect((await findByLabelText("Theme")).props.accessibilityRole).toBe("radiogroup");
    const radios = await findAllByRole("radio");
    expect(radios.map((r) => !!r.props.accessibilityState?.checked)).toEqual([true, false, false]);
    expect(radios.map((r) => r.props.accessibilityLabel)).toEqual(["Auto", "Light", "Dark"]);
  });

  it("gives every segment a touch target of at least 48dp", async () => {
    const { findAllByRole } = await setup("auto");
    for (const radio of await findAllByRole("radio")) {
      expect(StyleSheet.flatten(radio.props.style).minHeight).toBeGreaterThanOrEqual(48);
    }
  });
});
