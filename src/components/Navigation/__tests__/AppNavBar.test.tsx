import React from "react";
import { Keyboard } from "react-native";
import { StackActions } from "@react-navigation/native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { AppNavBar } from "../AppNavBar";
import { useMarkQuizInProgress } from "../../../../hooks/useQuizInProgress";
import { ThemeProvider } from "../../../../context/ThemeContext";
import { WithSafeArea } from "../../../../tests/safeAreaTestUtils";
import { THEMES, parse, over, ratio } from "../../../../tests/contrast";
import i18n from "../../../../i18n";

const renderBar = (routeName: string | undefined, ref = makeRef()) =>
  render(
    <WithSafeArea>
      <ThemeProvider>
        <AppNavBar navigationRef={ref} routeName={routeName} />
      </ThemeProvider>
    </WithSafeArea>,
  );

function makeRef(ready = true, routes: string[] = []) {
  return {
    navigate: jest.fn(),
    dispatch: jest.fn(),
    isReady: jest.fn(() => ready),
    getState: jest.fn(() => ({ routes: routes.map((name) => ({ name })) })),
  } as never as Parameters<typeof AppNavBar>[0]["navigationRef"] & {
    navigate: jest.Mock;
    dispatch: jest.Mock;
  };
}

describe("AppNavBar", () => {
  it.each(["Home", "Explore", "Map", "Quiz", "Favorites"])("is visible on %s", async (name) => {
    const { queryByTestId } = renderBar(name);
    await act(async () => {});
    expect(queryByTestId("app-nav-bar")).toBeTruthy();
  });

  it.each(["CountryDetails", "QuizResults", "Comparison", "Settings", "QuizStats", undefined])(
    "is hidden on %s",
    async (name) => {
      const { queryByTestId } = renderBar(name);
      await act(async () => {});
      expect(queryByTestId("app-nav-bar")).toBeNull();
    },
  );

  describe("while a quiz is in progress", () => {
    const Run = ({ active = true }: { active?: boolean }) => {
      useMarkQuizInProgress(active);
      return null;
    };
    const tree = (routeName: string, runs: React.ReactNode) => (
      <WithSafeArea>
        <ThemeProvider>
          {runs}
          <AppNavBar navigationRef={makeRef()} routeName={routeName} />
        </ThemeProvider>
      </WithSafeArea>
    );

    it("is hidden on Quiz and returns when the run ends", async () => {
      const { queryByTestId, rerender } = render(tree("Quiz", <Run />));
      await act(async () => {});
      expect(queryByTestId("app-nav-bar")).toBeNull();

      rerender(tree("Quiz", <Run active={false} />));
      expect(queryByTestId("app-nav-bar")).toBeTruthy();
    });

    it.each(["Home", "Explore", "Map", "Favorites"])("stays visible on %s", async (name) => {
      const { queryByTestId } = render(tree(name, <Run />));
      await act(async () => {});
      expect(queryByTestId("app-nav-bar")).toBeTruthy();
    });

    it("stays hidden while another quiz screen is still running", async () => {
      const both = (second: boolean) =>
        tree("Quiz", [<Run key="first" />, second ? <Run key="second" /> : null]);
      const { queryByTestId, rerender } = render(both(true));
      await act(async () => {});
      rerender(both(false));
      expect(queryByTestId("app-nav-bar")).toBeNull();
    });
  });

  it("navigates with navigation.navigate when an item is pressed", async () => {
    const ref = makeRef();
    const { getByTestId } = renderBar("Explore", ref);
    await act(async () => {});
    fireEvent.press(getByTestId("app-nav-bar-item-Map"));
    expect(ref.navigate).toHaveBeenCalledWith("Map");
    expect(ref.navigate).toHaveBeenCalledTimes(1);
  });

  it("pops back to a route already in the stack instead of pushing a duplicate", async () => {
    const ref = makeRef(true, ["Home", "Explore"]);
    const { getByTestId } = renderBar("Explore", ref);
    await act(async () => {});
    fireEvent.press(getByTestId("app-nav-bar-item-Home"));
    expect(ref.dispatch).toHaveBeenCalledWith(StackActions.popTo("Home"));
    expect(ref.navigate).not.toHaveBeenCalled();
  });

  it("is a no-op when the active tab is pressed", async () => {
    const ref = makeRef(true, ["Home"]);
    const { getByTestId } = renderBar("Home", ref);
    await act(async () => {});
    fireEvent.press(getByTestId("app-nav-bar-item-Home"));
    expect(ref.navigate).not.toHaveBeenCalled();
    expect(ref.dispatch).not.toHaveBeenCalled();
  });

  it("keeps the stack bounded over repeated Home/Explore taps", async () => {
    // Model the stack the way the router would after each bar action.
    let stack = ["Home"];
    const ref = makeRef(true);
    (ref.getState as jest.Mock).mockImplementation(() => ({
      routes: stack.map((name) => ({ name })),
    }));
    ref.navigate.mockImplementation((n: string) => stack.push(n));
    ref.dispatch.mockImplementation((action: { payload: { name: string } }) => {
      stack = stack.slice(0, stack.indexOf(action.payload.name) + 1);
    });
    let current = "Home";
    const utils = renderBar(current, ref);
    await act(async () => {});
    for (let i = 0; i < 4; i++) {
      const next = current === "Home" ? "Explore" : "Home";
      fireEvent.press(utils.getByTestId(`app-nav-bar-item-${next}`));
      current = next;
      utils.rerender(
        <WithSafeArea>
          <ThemeProvider>
            <AppNavBar navigationRef={ref} routeName={current} />
          </ThemeProvider>
        </WithSafeArea>,
      );
      await act(async () => {});
    }
    expect(stack.length).toBeLessThanOrEqual(2);
  });

  it("hides while the keyboard is visible and cleans up listeners", async () => {
    const handlers: Record<string, () => void> = {};
    const remove = jest.fn();
    const spy = jest.spyOn(Keyboard, "addListener").mockImplementation(((
      event: string,
      cb: () => void,
    ) => {
      handlers[event] = cb;
      return { remove };
    }) as never);
    const { queryByTestId, unmount } = renderBar("Home");
    await act(async () => {});
    expect(queryByTestId("app-nav-bar")).toBeTruthy();
    act(() => handlers.keyboardDidShow());
    expect(queryByTestId("app-nav-bar")).toBeNull();
    act(() => handlers.keyboardDidHide());
    expect(queryByTestId("app-nav-bar")).toBeTruthy();
    unmount();
    expect(remove).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("does not navigate before the container is ready", async () => {
    const ref = makeRef(false);
    const { getByTestId } = renderBar("Home", ref);
    await act(async () => {});
    fireEvent.press(getByTestId("app-nav-bar-item-Quiz"));
    expect(ref.navigate).not.toHaveBeenCalled();
  });

  it("marks only the current route as selected and labels every item", async () => {
    const { getByTestId, getByLabelText } = renderBar("Explore");
    await act(async () => {});
    expect(getByTestId("app-nav-bar-item-Explore").props.accessibilityState).toEqual({
      selected: true,
    });
    for (const other of ["Home", "Map", "Quiz", "Favorites"]) {
      expect(getByTestId(`app-nav-bar-item-${other}`).props.accessibilityState).toEqual({
        selected: false,
      });
    }
    ["Home", "Explore", "Map", "Quiz", "Favorites"].forEach((label) =>
      expect(getByLabelText(label)).toBeTruthy(),
    );
  });
});

describe("AppNavBar Favorites label", () => {
  afterEach(() => i18n.changeLanguage("en"));

  it.each(["en", "de", "es", "fr", "pl"] as const)(
    "labels the Favorites item with the %s favorites string",
    async (lng) => {
      await i18n.changeLanguage(lng);
      const { getByTestId, queryByTestId } = renderBar("Favorites");
      await act(async () => {});
      const copy = jest.requireActual(`../../../../locales/${lng}.json`) as Record<string, string>;
      expect(getByTestId("app-nav-bar-item-Favorites").props.accessibilityLabel).toBe(
        copy.favorites,
      );
      expect(queryByTestId("app-nav-bar-item-Settings")).toBeNull();
    },
  );
});

describe.each(THEMES)("AppNavBar contrast (%s theme)", (_name, theme) => {
  const { colors } = theme;
  // The bar surface is 95% opaque over the screen; the surface itself is the worst case.
  const pill = over(parse(colors.primaryLight), parse(colors.surface));

  it("keeps the active icon at 4.5:1 over the pill", () => {
    expect(ratio(parse(colors.buttonStrong), pill)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps inactive icons at 3:1 (non-text) over the bar", () => {
    expect(ratio(parse(colors.textSecondary), parse(colors.surface))).toBeGreaterThanOrEqual(3);
  });
});
