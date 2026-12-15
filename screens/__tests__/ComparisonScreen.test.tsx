import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { ComparisonScreen } from "../ComparisonScreen";
import { StyleSheet } from "react-native";
import { ThemeProvider } from "../../context/ThemeContext";
import { THEMES, parse, ratio } from "../../tests/contrast";
import { withTheme } from "../../tests/renderWithTheme";
import { triggerMediumHaptic } from "../../utils/haptics";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside ComparisonScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import "../../i18n";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";

jest.mock("../../utils/haptics", () => ({
  triggerLightHaptic: jest.fn(),
  triggerMediumHaptic: jest.fn(),
}));

const TWO = [
  { code: "US", translations: { en: { name: "United States" } } },
  { code: "FR", translations: { en: { name: "France" } } },
] as unknown[];

const renderComparison = async (initialCountries: unknown[] = TWO) => {
  const utils = render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <ComparisonScreen
            route={{ params: { initialCountries } } as never}
            navigation={{ setOptions: jest.fn() } as never}
          />
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );
  await act(async () => {});
  return utils;
};

describe("ComparisonScreen", () => {
  it("should allow selecting countries", async () => {
    const { getByTestId } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <ComparisonScreen
              route={{ params: {} } as never}
              navigation={{ setOptions: jest.fn() } as never}
            />
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );

    // ThemeProvider reads the persisted preference from AsyncStorage on
    // mount and shows a splash screen until that promise settles.
    await act(async () => {});

    fireEvent.press(getByTestId("add-country-btn"));

    expect(getByTestId("picker-search")).toBeTruthy();
  });

  it("should show comparison table when 2+ countries selected", async () => {
    const mockCountries = [
      { code: "US", translations: { en: { name: "United States" } } },
      { code: "FR", translations: { en: { name: "France" } } },
    ] as never;

    const { getByText } = render(
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <ComparisonScreen
              route={{ params: { initialCountries: mockCountries } } as never}
              navigation={{ setOptions: jest.fn() } as never}
            />
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>,
    );

    await act(async () => {});

    expect(getByText("Capital")).toBeTruthy();
  });

  it("labels the chip remove control as a button naming the country", async () => {
    const { getByTestId } = await renderComparison();
    const remove = getByTestId("remove-country-FR");
    expect(remove.props.accessibilityRole).toBe("button");
    expect(remove.props.accessibilityLabel).toBe("Remove France from comparison");
  });

  it("draws the screen background", async () => {
    const { getByTestId } = await renderComparison();
    expect(getByTestId("screen-background", { includeHiddenElements: true })).toBeTruthy();
  });

  describe("clear all", () => {
    beforeEach(() => jest.clearAllMocks());

    it("is hidden until a country is selected", async () => {
      const { queryByTestId } = await renderComparison([]);
      expect(queryByTestId("clear-comparison-btn")).toBeNull();
    });

    it("cancelling keeps every country and has no side effects", async () => {
      const { getByTestId, getByText, queryByText } = await renderComparison();

      fireEvent.press(getByTestId("clear-comparison-btn"));
      expect(getByText("Clear comparison?")).toBeTruthy();

      fireEvent.press(getByText("Cancel"));
      expect(queryByText("Clear comparison?")).toBeNull();
      expect(getByText("Capital")).toBeTruthy();
      expect(getByTestId("remove-country-US")).toBeTruthy();
      expect(getByTestId("remove-country-FR")).toBeTruthy();
      expect(triggerMediumHaptic).not.toHaveBeenCalled();
    });

    it("confirming clears the selection and the table", async () => {
      const { getByTestId, getByText, queryByTestId, queryByText } = await renderComparison();

      fireEvent.press(getByTestId("clear-comparison-btn"));
      fireEvent.press(getByText("Clear"));

      expect(queryByTestId("remove-country-US")).toBeNull();
      expect(queryByTestId("remove-country-FR")).toBeNull();
      expect(queryByText("Capital")).toBeNull();
      expect(queryByText("Clear comparison?")).toBeNull();
    });

    it("a double tap on Clear confirms only once", async () => {
      const { getByTestId, getByText } = await renderComparison();

      fireEvent.press(getByTestId("clear-comparison-btn"));
      const confirm = getByText("Clear");
      // Both taps land before React re-renders, like a real fast double tap.
      act(() => {
        fireEvent.press(confirm);
        fireEvent.press(confirm);
      });

      expect(triggerMediumHaptic).toHaveBeenCalledTimes(1);
    });

    it("can be confirmed again after a new selection", async () => {
      const { getByTestId, getByText } = await renderComparison();
      fireEvent.press(getByTestId("clear-comparison-btn"));
      fireEvent.press(getByText("Clear"));

      fireEvent.press(getByTestId("add-country-btn"));
      fireEvent.changeText(getByTestId("picker-search"), "France");
      fireEvent.press(getByTestId("picker-item-FR"));
      fireEvent.press(getByTestId("clear-comparison-btn"));
      fireEvent.press(getByText("Clear"));

      expect(triggerMediumHaptic).toHaveBeenCalledTimes(2);
    });
  });

  describe("selection edge cases", () => {
    const THREE = [...TWO, { code: "DE", translations: { en: { name: "Germany" } } }] as unknown[];

    beforeEach(() => jest.clearAllMocks());

    it("with one country there is no table; removing one of two hides it and keeps the other", async () => {
      const { getByTestId, queryByText, queryByTestId } = await renderComparison();
      fireEvent.press(getByTestId("remove-country-US"));
      expect(queryByTestId("remove-country-US")).toBeNull();
      expect(getByTestId("remove-country-FR")).toBeTruthy();
      expect(queryByText("Capital")).toBeNull();
    });

    it("with no countries it shows only the add control", async () => {
      const { getByTestId, queryByTestId, queryByText } = await renderComparison([]);
      expect(getByTestId("add-country-btn")).toBeTruthy();
      expect(queryByTestId("clear-comparison-btn")).toBeNull();
      expect(queryByText("Capital")).toBeNull();
    });

    it("offers no third country and brings the add control back after a removal", async () => {
      const { getByTestId, queryByTestId } = await renderComparison();
      expect(queryByTestId("add-country-btn")).toBeNull();
      fireEvent.press(getByTestId("remove-country-FR"));
      expect(getByTestId("add-country-btn")).toBeTruthy();
    });

    it("keeps only the first two of three preselected countries", async () => {
      const { queryByTestId } = await renderComparison(THREE);
      expect(queryByTestId("remove-country-DE")).toBeNull();
      expect(queryByTestId("add-country-btn")).toBeNull();
    });

    it("fits two columns with no horizontal scrolling", async () => {
      const { getByTestId } = await renderComparison();
      const table = getByTestId("comparison-table");
      const horizontal = [table, ...table.findAll(() => true)].filter((n) => n.props.horizontal);
      expect(horizontal).toHaveLength(0);
      const columns = ["comparison-column-US", "comparison-column-FR"].map((id) =>
        StyleSheet.flatten(getByTestId(id).props.style),
      );
      for (const column of columns) {
        expect(column.flex).toBe(1);
        expect(column.width).toBeUndefined();
        expect(column.minWidth).toBeUndefined();
      }
    });

    it("removes exactly the pressed chip", async () => {
      const { getByTestId, queryByTestId } = await renderComparison();
      fireEvent.press(getByTestId("remove-country-FR"));
      expect(queryByTestId("remove-country-FR")).toBeNull();
      expect(getByTestId("remove-country-US")).toBeTruthy();
    });

    it("the picker does not offer a country that is already selected", async () => {
      const { getByTestId, queryByTestId } = await renderComparison(TWO.slice(0, 1));
      fireEvent.press(getByTestId("add-country-btn"));
      // Search so both rows are inside the virtualised window.
      fireEvent.changeText(getByTestId("picker-search"), "United States");
      expect(queryByTestId("picker-item-US")).toBeNull();
      fireEvent.changeText(getByTestId("picker-search"), "France");
      expect(getByTestId("picker-item-FR")).toBeTruthy();
    });

    it("every chip remove label names its own country", async () => {
      const { getByTestId } = await renderComparison();
      expect(getByTestId("remove-country-US").props.accessibilityLabel).toBe(
        "Remove United States from comparison",
      );
      expect(getByTestId("remove-country-FR").props.accessibilityLabel).toBe(
        "Remove France from comparison",
      );
    });

    it("cancelling leaves the selection intact and a later clear still works", async () => {
      const { getByTestId, getByText, queryByTestId } = await renderComparison();
      fireEvent.press(getByTestId("clear-comparison-btn"));
      fireEvent.press(getByText("Cancel"));
      fireEvent.press(getByTestId("clear-comparison-btn"));
      fireEvent.press(getByText("Clear"));
      expect(queryByTestId("remove-country-US")).toBeNull();
      expect(triggerMediumHaptic).toHaveBeenCalledTimes(1);
    });

    it("picker rows and the picker close control are at least 48dp", async () => {
      const { getByTestId } = await renderComparison(TWO.slice(0, 1));
      fireEvent.press(getByTestId("add-country-btn"));
      fireEvent.changeText(getByTestId("picker-search"), "France");
      const close = StyleSheet.flatten(getByTestId("picker-close-btn").props.style);
      expect(close.minWidth).toBeGreaterThanOrEqual(48);
      expect(close.minHeight).toBeGreaterThanOrEqual(48);
      const row = StyleSheet.flatten(getByTestId("picker-item-FR").props.style);
      expect(row.minHeight).toBeGreaterThanOrEqual(48);
    });
  });

  describe("arriving from a country with one preselected", () => {
    const ONE = TWO.slice(0, 1);
    const HINT = "Add one more country";

    it("has a back button and says to add one more country", async () => {
      const goBack = jest.fn();
      const view = render(
        <WithSafeArea>
          <NavigationContainer>
            <ThemeProvider>
              <ComparisonScreen
                route={{ params: { initialCountries: ONE } } as never}
                navigation={{ goBack, navigate: jest.fn() } as never}
              />
            </ThemeProvider>
          </NavigationContainer>
        </WithSafeArea>,
      );
      await act(async () => {});

      expect(view.queryByText("Compare countries")).toBeNull();
      expect(view.getByText(HINT)).toBeTruthy();
      fireEvent.press(view.getByLabelText("Go back"));
      expect(goBack).toHaveBeenCalledTimes(1);
    });

    it("closes the picker on pick and replaces the hint with the table", async () => {
      const view = await renderComparison(ONE);
      fireEvent.press(view.getByTestId("add-country-btn"));
      expect(view.getByText("Select a country")).toBeTruthy();
      fireEvent.changeText(view.getByTestId("picker-search"), "France");
      fireEvent.press(view.getByTestId("picker-item-FR"));

      expect(view.queryByTestId("picker-search")).toBeNull();
      expect(view.queryByText(HINT)).toBeNull();
      expect(view.getByTestId("comparison-table")).toBeTruthy();
    });
  });

  it("keeps every control at least 48dp", async () => {
    // One country: the only state that shows chip, add and clear controls at once.
    const { getByTestId } = await renderComparison(TWO.slice(0, 1));
    const size = (id: string) => {
      const style = StyleSheet.flatten(getByTestId(id).props.style) ?? {};
      return [style.minWidth, style.minHeight];
    };
    expect(size("remove-country-US")).toEqual([48, 48]);
    expect(size("clear-comparison-btn")[1]).toBeGreaterThanOrEqual(48);
    expect(size("add-country-btn")[1]).toBeGreaterThanOrEqual(48);
  });
});

describe.each(THEMES)("ComparisonScreen contrast (%s theme)", (_name, tokens) => {
  it("chip, add and clear labels meet 4.5:1 on their fills", () => {
    const { getByText } = render(
      <WithSafeArea>
        {withTheme(
          tokens,
          <ComparisonScreen
            route={{ params: { initialCountries: TWO.slice(0, 1) } } as never}
            navigation={{ setOptions: jest.fn() } as never}
          />,
        )}
      </WithSafeArea>,
    );
    for (const label of ["United States", "Add Country", "Clear all"]) {
      const node = getByText(label);
      const color = (StyleSheet.flatten(node.props.style) as { color: string }).color;
      let fill: string | undefined;
      for (let n = node.parent; n && !fill; n = n.parent) {
        fill = (StyleSheet.flatten(n.props.style) as { backgroundColor?: string } | undefined)
          ?.backgroundColor;
      }
      expect(fill).toBeDefined();
      const contrast = ratio(parse(color), parse(fill as string));
      expect([label, contrast >= 4.5]).toEqual([label, true]);
    }
  });
});
