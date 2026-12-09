import React from "react";
import { act } from "@testing-library/react-native";
import { cancelAnimation, withRepeat, withTiming } from "react-native-reanimated";
import { NavigationContext } from "@react-navigation/native";
import { FlightPath } from "../FlightPath";
import { renderWithTheme } from "./renderWithTheme";

const path: React.ComponentProps<typeof FlightPath>["path"] = [
  { x: 250, y: 100 },
  { x: 290, y: 20 },
  { x: 160, y: -10 },
  { x: 30, y: 70 },
];

const makeNavigation = (focused: boolean) => {
  const handlers: Record<string, Array<() => void>> = { focus: [], blur: [] };
  return {
    navigation: {
      isFocused: () => focused,
      addListener: (event: string, h: () => void) => {
        handlers[event].push(h);
        return () => undefined;
      },
    },
    emit: (event: "focus" | "blur") => act(() => handlers[event].forEach((h) => h())),
  };
};

const renderFlight = (navigation: unknown) =>
  renderWithTheme(
    <NavigationContext.Provider value={navigation as never}>
      <FlightPath width={320} height={300} path={path} origin={path[0]} />
    </NavigationContext.Provider>,
  );

describe("FlightPath", () => {
  beforeEach(() => jest.clearAllMocks());

  it("loops one 5.6 s cycle while the screen is focused", async () => {
    await renderFlight(makeNavigation(true).navigation);
    expect(withTiming).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 5600 }));
    expect(withRepeat).toHaveBeenCalledWith(expect.anything(), -1, false);
  });

  it("does not start the loop on an unfocused screen, and stops it on blur", async () => {
    const { navigation, emit } = makeNavigation(false);
    await renderFlight(navigation);
    expect(withRepeat).not.toHaveBeenCalled();

    emit("focus");
    expect(withRepeat).toHaveBeenCalledTimes(1);

    (cancelAnimation as jest.Mock).mockClear();
    emit("blur");
    expect(cancelAnimation).toHaveBeenCalled();
  });
});
