import React from "react";
import { fireEvent } from "@testing-library/react-native";
import { I18nManager, StyleSheet } from "react-native";
import { withSpring } from "react-native-reanimated";
import { SegmentedControl } from "../SegmentedControl";
import { MODES, renderWithTheme } from "./renderWithTheme";

const spring = withSpring as jest.Mock;

type Key = "auto" | "light" | "dark";
const options: { key: Key; label: string }[] = [
  { key: "auto", label: "Auto" },
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
];

describe.each(MODES)("SegmentedControl (%s)", (mode) => {
  beforeEach(() => jest.clearAllMocks());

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

  it("snaps the indicator on layout and springs only when the active segment changes", async () => {
    const { findByLabelText, rerenderUi } = await setup("light");
    spring.mockClear();
    fireEvent(await findByLabelText("Theme"), "layout", {
      nativeEvent: { layout: { width: 306, height: 54, x: 0, y: 0 } },
    });
    expect(spring).not.toHaveBeenCalled();
    rerenderUi(
      <SegmentedControl<Key>
        options={options}
        value="dark"
        onChange={jest.fn()}
        accessibilityLabel="Theme"
      />,
    );
    expect(spring).toHaveBeenCalledTimes(1);
    expect(spring.mock.calls[0][0]).toBe(200);
  });

  it("springs the indicator leftwards in a right-to-left layout", async () => {
    const rtl = jest.replaceProperty(I18nManager, "isRTL", true);
    try {
      const { findByLabelText, rerenderUi } = await setup("light");
      fireEvent(await findByLabelText("Theme"), "layout", {
        nativeEvent: { layout: { width: 306, height: 54, x: 0, y: 0 } },
      });
      rerenderUi(
        <SegmentedControl<Key>
          options={options}
          value="dark"
          onChange={jest.fn()}
          accessibilityLabel="Theme"
        />,
      );
      expect(spring).toHaveBeenLastCalledWith(-200, expect.anything());
    } finally {
      rtl.restore();
    }
  });

  it("hides the indicator and selects nothing when value is not among the options", async () => {
    const { findByTestId, findAllByRole } = await renderWithTheme(
      <SegmentedControl<string>
        options={options}
        value="missing"
        onChange={jest.fn()}
        accessibilityLabel="Theme"
      />,
      mode,
    );
    expect(
      StyleSheet.flatten((await findByTestId("segmented-indicator")).props.style).opacity,
    ).toBe(0);
    const radios = await findAllByRole("radio");
    expect(radios.every((r) => !r.props.accessibilityState?.checked)).toBe(true);
  });
});
