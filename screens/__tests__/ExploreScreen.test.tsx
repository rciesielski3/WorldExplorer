import React from "react";
import { FlatList } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import ExploreScreen from "../ExploreScreen";
import { ThemeProvider } from "../../context/ThemeContext";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside ExploreScreen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import "../../i18n";
import * as countriesUtils from "../../utils/countries";
import { countries, getSearchableCountryText } from "../../utils/countries";
import { normalizeSearchText } from "../../utils/normalize";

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
});
