import React from "react";
import { FlatList, StyleSheet } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import ExploreScreen from "../ExploreScreen";
import { commonTokens, lightTheme } from "../../theme/tokens";
import { ThemeProvider } from "../../context/ThemeContext";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside ExploreScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import "../../i18n";
import * as countriesUtils from "../../utils/countries";
import { countries, getSearchableCountryText } from "../../utils/countries";
import { normalizeSearchText } from "../../utils/normalize";
import { logger } from "../../utils/logger";

// AdBanner renders a native react-native-google-mobile-ads component that
// isn't mocked anywhere in this repo (no screen test has rendered it yet).
// Stub it out here since ad delivery isn't what this test exercises.
jest.mock("../../src/components/AdBanner", () => "AdBanner");

const textOf = (node: { props: { children?: unknown } }) => [node.props.children].flat().join("");

const mockToggleFavorite = jest.fn().mockResolvedValue(undefined);
let mockFavorites = new Set<string>();
jest.mock("../../context/FavoritesContext", () => ({
  useFavorites: () => ({
    favorites: mockFavorites,
    isFavorited: (code: string) => mockFavorites.has(code),
    toggleFavorite: mockToggleFavorite,
    getFavorites: () => [...mockFavorites],
    isLoading: false,
  }),
}));

const navigate = jest.fn();

const renderExploreScreen = () =>
  render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <ExploreScreen
            navigation={{ navigate } as any}
            route={{ key: "Explore", name: "Explore" } as any}
          />
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );

describe("ExploreScreen", () => {
  beforeEach(() => {
    navigate.mockClear();
    mockToggleFavorite.mockClear();
    mockFavorites = new Set();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows no title card, only the search field, and still names the screen", async () => {
    const { queryByText, getByRole, getByPlaceholderText } = renderExploreScreen();
    await act(async () => {});

    expect(queryByText("Explore countries")).toBeNull();
    expect(queryByText(/Discover countries/)).toBeNull();
    expect(getByRole("header", { name: "Explore countries" })).toBeTruthy();
    expect(getByPlaceholderText("Search country or capital...")).toBeTruthy();
  });

  it("uses the same search box as Favorites, on the same 16dp inset", async () => {
    const { getByTestId } = renderExploreScreen();
    await act(async () => {});

    const box = getByTestId("search-container");
    const style = StyleSheet.flatten(box.props.style);
    expect(style.backgroundColor).toBe(lightTheme.colors.surface);
    expect(style.borderColor).toBe(lightTheme.colors.borderStrong);
    expect(style.marginTop).toBe(commonTokens.spacing.xs);
    expect(style.marginBottom).toBe(commonTokens.spacing.sm);
    // The list container already pads 16dp, so the box adds no margin of its own,
    // and no card around it adds a second frame.
    expect(style.marginHorizontal).toBeUndefined();
    let parent = box.parent;
    while (parent) {
      // The host view's composite wrapper carries the box's own border.
      if (parent.props.testID === "search-container") {
        parent = parent.parent;
        continue;
      }
      expect(StyleSheet.flatten(parent.props.style)?.borderWidth).toBeUndefined();
      parent = parent.parent;
    }
  });

  it("preselects the region from the route, again on each new request, and All still works", async () => {
    const element = (params?: { region?: string }) => (
      <WithSafeArea>
        <NavigationContainer>
          <ThemeProvider>
            <ExploreScreen
              navigation={{ navigate } as any}
              route={{ key: "Explore", name: "Explore", params } as any}
            />
          </ThemeProvider>
        </NavigationContainer>
      </WithSafeArea>
    );
    const view = render(element({ region: "Asia" }));
    await act(async () => {});
    const selected = (key: string) =>
      view.getByTestId(`region-chip-${key}`).props.accessibilityState.selected;
    expect(selected("asia")).toBe(true);

    fireEvent.press(view.getByTestId("region-chip-all"));
    expect(selected("all")).toBe(true);
    expect(textOf(view.getByTestId("explore-result-count"))).toContain(String(countries.length));

    // The same continent tapped on Home again arrives as a new params object.
    fireEvent.changeText(view.getByTestId("search-input"), "pol");
    view.rerender(element({ region: "Asia" }));
    expect(selected("asia")).toBe(true);
    expect(view.getByTestId("search-input").props.value).toBe("");

    // Coming back through the nav bar carries no region and keeps the filter.
    view.rerender(element(undefined));
    expect(selected("asia")).toBe(true);
  });

  it("filters the country list by name or capital as the user types", async () => {
    const { getByTestId, queryByText } = renderExploreScreen();

    // ThemeProvider reads the persisted preference from AsyncStorage on
    // mount and shows a splash screen until that promise settles; fetching
    // countries also resolves asynchronously.
    await act(async () => {});

    const input = getByTestId("search-input");
    fireEvent.changeText(input, "Andorra");

    await waitFor(() => {
      expect(queryByText("Andorra")).toBeTruthy();
    });

    fireEvent.changeText(input, "Vella"); // Andorra's capital: Andorra la Vella

    await waitFor(() => {
      expect(queryByText("Andorra")).toBeTruthy();
    });

    fireEvent.changeText(input, "zzzznonexistentcountryzzzz");

    await waitFor(() => {
      expect(queryByText("Andorra")).toBeNull();
    });
  });

  it("navigates to Comparison with the selected country when the compare button is pressed", async () => {
    const { getByTestId } = renderExploreScreen();

    await act(async () => {});

    fireEvent.press(getByTestId("compare-AD"));

    expect(navigate).toHaveBeenCalledWith(
      "Comparison",
      expect.objectContaining({
        initialCountries: expect.arrayContaining([expect.objectContaining({ code: "AD" })]),
      }),
    );
  });

  const countFor = (query: string, region?: string) =>
    countries.filter(
      (c) =>
        (!region || c.region === region) &&
        getSearchableCountryText(c).includes(normalizeSearchText(query)),
    ).length;

  it("shows Poland and hides France for 'pol', and the reverse for 'fra'", async () => {
    const { getByTestId, queryByText, findByText } = renderExploreScreen();
    await act(async () => {});

    fireEvent.changeText(getByTestId("search-input"), "pol");
    expect(await findByText("Poland")).toBeTruthy();
    expect(queryByText("France")).toBeNull();

    fireEvent.changeText(getByTestId("search-input"), "fra");
    expect(await findByText("France")).toBeTruthy();
    expect(queryByText("Poland")).toBeNull();
  });

  it("finds Côte d'Ivoire (shown as Ivory Coast in English) with the unaccented query 'cote'", async () => {
    const { getByTestId, findByText } = renderExploreScreen();
    await act(async () => {});
    fireEvent.changeText(getByTestId("search-input"), "cote");
    expect(await findByText("Ivory Coast")).toBeTruthy();
  });

  it("combines the region chip and the query (AND)", async () => {
    const { getByTestId, getByLabelText, queryByText, findByText } = renderExploreScreen();
    await act(async () => {});

    fireEvent.changeText(getByTestId("search-input"), "pol");
    fireEvent.press(getByLabelText("Asia"));
    expect(queryByText("Poland")).toBeNull();

    fireEvent.press(getByLabelText("Europe"));
    expect(await findByText("Poland")).toBeTruthy();
  });

  it("resets the query and shows the full list with the clear button", async () => {
    const { getByTestId, queryByTestId, getByText } = renderExploreScreen();
    await act(async () => {});
    fireEvent.changeText(getByTestId("search-input"), "pol");
    expect(textOf(getByTestId("explore-result-count"))).toBe(`Countries: ${countFor("pol")}`);

    fireEvent.press(getByTestId("clear-btn"));

    expect(getByTestId("search-input").props.value).toBe("");
    expect(queryByTestId("clear-btn")).toBeNull();
    expect(textOf(getByTestId("explore-result-count"))).toBe(`Countries: ${countries.length}`);
    expect(getByText("Afghanistan")).toBeTruthy();
  });

  it("shows an empty state whose CTA clears both the query and the region", async () => {
    const { getByTestId, getByLabelText, getByRole, queryByTestId, getByText } =
      renderExploreScreen();
    await act(async () => {});

    fireEvent.press(getByLabelText("Asia"));
    fireEvent.changeText(getByTestId("search-input"), "zzzznonexistentzzzz");
    expect(getByTestId("empty-state-card")).toBeTruthy();

    fireEvent.press(getByRole("button", { name: "Clear filters" }));

    expect(queryByTestId("empty-state-card")).toBeNull();
    expect(getByTestId("search-input").props.value).toBe("");
    expect(getByLabelText("All").props.accessibilityState).toEqual({ selected: true });
    expect(getByLabelText("Asia").props.accessibilityState).toEqual({ selected: false });
    expect(getByText("Afghanistan")).toBeTruthy();
  });

  it("announces the result count politely and updates it with the filters", async () => {
    const { getByTestId, getByLabelText } = renderExploreScreen();
    await act(async () => {});

    const count = getByTestId("explore-result-count");
    expect(count.props.accessibilityLiveRegion).toBe("polite");
    expect(textOf(count)).toBe(`Countries: ${countries.length}`);

    fireEvent.press(getByLabelText("Oceania"));
    expect(textOf(getByTestId("explore-result-count"))).toBe(
      `Countries: ${countFor("", "Oceania")}`,
    );

    fireEvent.changeText(getByTestId("search-input"), "Andorra");
    fireEvent.press(getByLabelText("Europe"));
    expect(textOf(getByTestId("explore-result-count"))).toBe("Countries: 1");
  });

  it("hides the result count while loading", async () => {
    jest.spyOn(countriesUtils, "fetchCountries").mockReturnValue(new Promise(() => {}));
    const { queryByTestId } = renderExploreScreen();
    await act(async () => {});
    expect(queryByTestId("explore-result-count")).toBeNull();
  });

  it("opens CountryDetails when a card is pressed", async () => {
    const { getByTestId } = renderExploreScreen();
    await act(async () => {});
    fireEvent.press(getByTestId("country-card-AD"));
    expect(navigate).toHaveBeenCalledWith(
      "CountryDetails",
      expect.objectContaining({ country: expect.objectContaining({ code: "AD" }) }),
    );
  });

  it("toggles the favorite from the heart without navigating", async () => {
    const { getByTestId } = renderExploreScreen();
    await act(async () => {});
    fireEvent.press(getByTestId("favorite-AD"));
    expect(mockToggleFavorite).toHaveBeenCalledWith("AD");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows the heart as filled for a saved country", async () => {
    mockFavorites = new Set(["AD"]);
    const { getByTestId } = renderExploreScreen();
    await act(async () => {});
    expect(getByTestId("favorite-AD").props.accessibilityState).toEqual({ selected: true });
  });

  it("lays the cards out in two columns, keyed by code3", async () => {
    const { UNSAFE_getByType } = renderExploreScreen();
    await act(async () => {});
    const list = UNSAFE_getByType(FlatList);
    expect(list.props.numColumns).toBe(2);
    expect(list.props.keyExtractor({ code3: "XYZ" })).toBe("XYZ");
    // Card height is not fixed (it grows with font scale), so no getItemLayout.
    expect(list.props.getItemLayout).toBeUndefined();
  });

  it("keeps the ad banner mounted", async () => {
    const { UNSAFE_getByType } = renderExploreScreen();
    await act(async () => {});
    expect(UNSAFE_getByType("AdBanner" as never)).toBeTruthy();
  });

  describe("search matching", () => {
    it("treats a whitespace-only query as no filter", async () => {
      const { getByTestId, getByText } = renderExploreScreen();
      await act(async () => {});
      fireEvent.changeText(getByTestId("search-input"), "   ");
      expect(textOf(getByTestId("explore-result-count"))).toBe(`Countries: ${countries.length}`);
      expect(getByText("Afghanistan")).toBeTruthy();
    });

    it("ignores surrounding whitespace and letter case", async () => {
      const { getByTestId, findByText, queryByText } = renderExploreScreen();
      await act(async () => {});
      fireEvent.changeText(getByTestId("search-input"), "  POLAND ");
      expect(await findByText("Poland")).toBeTruthy();
      expect(queryByText("France")).toBeNull();
    });

    it("finds a country by a capital typed in capitals only", async () => {
      const { getByTestId, findByText, queryByText } = renderExploreScreen();
      await act(async () => {});
      fireEvent.changeText(getByTestId("search-input"), "WARSAW");
      expect(await findByText("Poland")).toBeTruthy();
      expect(queryByText("France")).toBeNull();
    });

    it("finds Poland by its Polish name typed without the accent", async () => {
      const pl = countries.find((c) => c.code === "PL")!;
      const plName = pl.translations.pl.name;
      const { getByTestId, findByText } = renderExploreScreen();
      await act(async () => {});
      fireEvent.changeText(getByTestId("search-input"), normalizeSearchText(plName));
      expect(await findByText("Poland")).toBeTruthy();
    });
  });

  describe("region chips", () => {
    it("moves the selected state with the pressed chip and back to All", async () => {
      const { getByLabelText } = renderExploreScreen();
      await act(async () => {});
      const selected = () =>
        ["All", "Europe", "Asia", "Americas", "Africa", "Oceania"].filter(
          (l) => getByLabelText(l).props.accessibilityState.selected,
        );
      expect(selected()).toEqual(["All"]);
      fireEvent.press(getByLabelText("Asia"));
      expect(selected()).toEqual(["Asia"]);
      fireEvent.press(getByLabelText("Oceania"));
      expect(selected()).toEqual(["Oceania"]);
      fireEvent.press(getByLabelText("All"));
      expect(selected()).toEqual(["All"]);
    });

    it("keeps the query when the region changes, and returns to the query-only result on All", async () => {
      const { getByTestId, getByLabelText } = renderExploreScreen();
      await act(async () => {});
      fireEvent.changeText(getByTestId("search-input"), "an");
      const count = () => textOf(getByTestId("explore-result-count"));
      expect(count()).toBe(`Countries: ${countFor("an")}`);

      fireEvent.press(getByLabelText("Europe"));
      expect(count()).toBe(`Countries: ${countFor("an", "Europe")}`);
      expect(getByTestId("search-input").props.value).toBe("an");

      fireEvent.press(getByLabelText("Africa"));
      expect(count()).toBe(`Countries: ${countFor("an", "Africa")}`);

      fireEvent.press(getByLabelText("All"));
      expect(count()).toBe(`Countries: ${countFor("an")}`);
      // sanity: the regional counts really differ from the combined one
      expect(countFor("an", "Europe")).toBeLessThan(countFor("an"));
    });

    it("shows the empty state when the query exists but only in another region", async () => {
      const { getByTestId, getByLabelText } = renderExploreScreen();
      await act(async () => {});
      fireEvent.changeText(getByTestId("search-input"), "Poland");
      fireEvent.press(getByLabelText("Oceania"));
      expect(getByTestId("empty-state-card")).toBeTruthy();
      expect(textOf(getByTestId("explore-result-count"))).toBe("Countries: 0");
    });
  });

  it("renders a lone result as a single card at half width", async () => {
    const { getByTestId, queryByTestId } = renderExploreScreen();
    await act(async () => {});
    fireEvent.changeText(getByTestId("search-input"), "Andorra");
    expect(textOf(getByTestId("explore-result-count"))).toBe("Countries: 1");
    expect(getByTestId("country-card-AD")).toBeTruthy();
    expect(queryByTestId("country-card-AF")).toBeNull();
    const root = StyleSheet.flatten(getByTestId("country-card-root-AD").props.style);
    expect(root.maxWidth).toBe("50%");
  });

  it("opens the pressed card's own country, not another one", async () => {
    const { getByTestId } = renderExploreScreen();
    await act(async () => {});
    fireEvent.press(getByTestId("country-card-AF"));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate.mock.calls[0][0]).toBe("CountryDetails");
    expect(navigate.mock.calls[0][1].country.code).toBe("AF");
  });

  it("compare opens Comparison with exactly that country and not the details", async () => {
    const { getByTestId } = renderExploreScreen();
    await act(async () => {});
    fireEvent.press(getByTestId("compare-AF"));
    expect(navigate).toHaveBeenCalledTimes(1);
    const [route, params] = navigate.mock.calls[0];
    expect(route).toBe("Comparison");
    expect(params.initialCountries).toHaveLength(1);
    expect(params.initialCountries[0].code).toBe("AF");
  });

  it("shows the skeleton and no cards while loading, then the cards once loaded", async () => {
    let resolve: (c: typeof countries) => void = () => undefined;
    jest.spyOn(countriesUtils, "fetchCountries").mockReturnValue(new Promise((r) => (resolve = r)));
    const { getByTestId, queryByTestId, queryByText } = renderExploreScreen();
    await act(async () => {});
    expect(getByTestId("explore-skeleton")).toBeTruthy();
    expect(queryByTestId("country-card-AD")).toBeNull();
    expect(queryByText(/no countries/i)).toBeNull();

    await act(async () => resolve(countries));
    expect(queryByTestId("explore-skeleton")).toBeNull();
    expect(getByTestId("country-card-AD")).toBeTruthy();
    expect(textOf(getByTestId("explore-result-count"))).toBe(`Countries: ${countries.length}`);
  });

  it("logs a failed fetch and shows the empty state instead of crashing", async () => {
    const error = jest.spyOn(logger, "error").mockImplementation(() => undefined);
    jest.spyOn(countriesUtils, "fetchCountries").mockRejectedValue(new Error("offline"));
    const { getByTestId, queryByTestId } = renderExploreScreen();
    await act(async () => {});
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toBe("Error fetching countries");
    expect(error.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        context: "ExploreScreen",
        metadata: { error: "offline" },
      }),
    );
    expect(queryByTestId("explore-skeleton")).toBeNull();
    expect(getByTestId("empty-state-card")).toBeTruthy();
    expect(textOf(getByTestId("explore-result-count"))).toBe("Countries: 0");
  });
});
