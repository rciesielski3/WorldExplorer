import React from "react";
import { fireEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { useReducedMotion, withSpring } from "react-native-reanimated";
import { ToggleSwitch } from "../ToggleSwitch";
import { setHapticsEnabledFlag } from "../../../../utils/haptics";
import { motion } from "../../../../theme/tokens";
import { MODES, renderWithTheme } from "./renderWithTheme";

const reduced = useReducedMotion as jest.Mock;
const spring = withSpring as jest.Mock;

describe.each(MODES)("ToggleSwitch motion and haptics (%s)", (mode) => {
  beforeEach(() => {
    jest.clearAllMocks();
    reduced.mockReturnValue(false);
    setHapticsEnabledFlag(true);
  });
  afterAll(() => setHapticsEnabledFlag(true));

  it("springs the thumb to the end stop (inside the track) with the pop spring", async () => {
    await renderWithTheme(<ToggleSwitch value onToggle={jest.fn()} label="Dark" />, mode);
    // track 56 - thumb 28 - 2 * padding 4 = 20 (the old 24 pushed the thumb past the edge)
    expect(spring).toHaveBeenCalledWith(20, motion.spring.pop);
  });

  it("does not spring under reduced motion", async () => {
    reduced.mockReturnValue(true);
    await renderWithTheme(<ToggleSwitch value onToggle={jest.fn()} label="Dark" />, mode);
    expect(spring).not.toHaveBeenCalled();
  });

  it("only reports the toggle; the thumb follows the controlled value", async () => {
    const onToggle = jest.fn();
    const { findByRole } = await renderWithTheme(
      <ToggleSwitch value={false} onToggle={onToggle} label="Dark" />,
      mode,
    );
    spring.mockClear();
    fireEvent.press(await findByRole("switch"));
    expect(onToggle).toHaveBeenCalledWith(true);
    expect(spring).not.toHaveBeenCalled();
  });

  it("is silent when haptics are turned off in preferences", async () => {
    setHapticsEnabledFlag(false);
    const { findByRole } = await renderWithTheme(
      <ToggleSwitch value={false} onToggle={jest.fn()} label="Dark" />,
      mode,
    );
    fireEvent.press(await findByRole("switch"));
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });
});
