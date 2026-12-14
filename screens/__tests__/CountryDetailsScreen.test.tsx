import React from "react";
import { StyleSheet, type ViewStyle } from "react-native";
import { render, fireEvent, act, cleanup, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { NavigationContainer, NavigationContext } from "@react-navigation/native";
import CountryDetailsScreen from "../CountryDetailsScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { countries, type Country } from "../../utils/countries";
import { getStyles } from "../../styles";
import { darkTheme, lightTheme } from "../../theme/tokens";
import { over, parse, ratio } from "../../tests/contrast";
import historicalFactsData from "../../data/historicalFacts.json";
// Side effect: initializes the shared i18next instance (resources + default
// "en" language) so `useTranslation()` inside the screen resolves real
// strings instead of returning undefined, matching how App.tsx bootstraps it.
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import i18n from "../../i18n";

jest.mock("../../utils/historicalFacts", () => ({
  fetchHistoricalFacts: jest.fn(() => Promise.resolve(["Fact one", "Fact two"])),
}));

// react-native-maps ships an untranspiled JSX build under Jest's CJS
// runtime (unrelated to this task — the screen only mounts <MapView> when
// the "map" tab is active, but the module is imported unconditionally at
// the top of the file). Stub it with plain View-based components so the
// module resolves without needing native code or a JSX build.
jest.mock("react-native-maps", () => {
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: View,
    Marker: View,
  };
});

// AdBanner pulls in react-native-google-mobile-ads, which requires a native
// TurboModule that doesn't exist under Jest. Stub it out — ad rendering is
// unrelated to this screen's favorites/facts behavior under test.
jest.mock("../../src/components/AdBanner", () => "AdBanner");

const mockCountry = countries[0];

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

const buildTree = (
  country: Country = mockCountry,
  params: { fromDailyChallenge?: boolean } = {},
  screenNavigation?: unknown,
) => {
  const screen = (
    <CountryDetailsScreen
      route={{ params: { country, ...params } } as any}
      navigation={{ setOptions: jest.fn(), navigate: mockNavigate, goBack: mockGoBack } as any}
    />
  );
  return (
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <FavoritesProvider>
            {screenNavigation ? (
              <NavigationContext.Provider value={screenNavigation as never}>
                {screen}
              </NavigationContext.Provider>
            ) : (
              screen
            )}
          </FavoritesProvider>
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>
  );
};

const renderScreen = (
  country: Country = mockCountry,
  params: { fromDailyChallenge?: boolean } = {},
  screenNavigation?: unknown,
) => render(buildTree(country, params, screenNavigation));

describe("CountryDetailsScreen", () => {
  it("should toggle the favorite button when pressed", async () => {
    const { getByTestId } = renderScreen();

    // ThemeProvider reads the persisted preference from AsyncStorage on
    // mount and shows a splash screen until that promise settles.
    await act(async () => {});

    const favoriteBtn = getByTestId("favorite-btn");
    expect(favoriteBtn).toBeTruthy();

    await act(async () => {
      fireEvent.press(favoriteBtn);
    });

    expect(favoriteBtn.props.accessibilityLabel).toBe("Remove from favorites");
  });

  it("should show historical facts on the Facts tab", async () => {
    const { getByText } = renderScreen();

    await act(async () => {});

    fireEvent.press(getByText("Facts"));

    await act(async () => {});

    expect(getByText("Fact one")).toBeTruthy();
    expect(getByText("Fact two")).toBeTruthy();
  });

  it("should label navigation, tabs and call-to-action buttons", async () => {
    const { getByLabelText, getByRole } = renderScreen();

    await act(async () => {});

    expect(getByLabelText("Go back").props.accessibilityRole).toBe("button");
    expect(getByLabelText("Open settings").props.accessibilityRole).toBe("button");
    expect(getByLabelText("Test Your Knowledge").props.accessibilityRole).toBe("button");
    expect(getByLabelText("Show on map").props.accessibilityRole).toBe("button");

    const factsTab = getByLabelText("Facts");
    expect(factsTab.props.accessibilityRole).toBe("tab");
    expect(factsTab.props.accessibilityState).toEqual({ selected: false });
    fireEvent.press(factsTab);
    expect(getByLabelText("Facts").props.accessibilityState).toEqual({ selected: true });
    expect(getByRole("tab", { name: "Facts", selected: true })).toBeTruthy();
  });

  it("shows short action labels and keeps the full phrases for screen readers", async () => {
    const { getByText, queryByText, getByRole } = renderScreen();

    await act(async () => {});

    expect(getByText("Test")).toBeTruthy();
    expect(queryByText("Test Your Knowledge")).toBeNull();
    expect(queryByText("Show on map")).toBeNull();
    expect(getByRole("button", { name: "Test Your Knowledge" })).toBeTruthy();
    expect(getByRole("button", { name: "Show on map" })).toBeTruthy();
  });

  it("keeps the usual quiz button behaviour outside the daily challenge", async () => {
    mockNavigate.mockClear();
    const { getByLabelText } = renderScreen();
    await act(async () => {});

    fireEvent.press(getByLabelText("Test Your Knowledge"));

    expect(mockNavigate).toHaveBeenCalledWith("Quiz", { country: mockCountry });
  });

  it("starts the quiz about this country when opened from the daily challenge", async () => {
    mockNavigate.mockClear();
    const { getByLabelText } = renderScreen(mockCountry, { fromDailyChallenge: true });
    await act(async () => {});

    fireEvent.press(getByLabelText("Test Your Knowledge"));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("Quiz", { countryQuiz: mockCountry.code });
  });

  it("goes back to the previous screen with the back button", async () => {
    mockGoBack.mockClear();
    const { getByLabelText } = renderScreen();
    await act(async () => {});

    fireEvent.press(getByLabelText("Go back"));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});

describe("CountryDetailsScreen country name localization", () => {
  const germany = countries.find((country) => country.code === "DE")!;

  afterEach(async () => {
    // i18next is a shared singleton; do not leak the language into other tests.
    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  it.each([
    ["en", "Germany"],
    ["pl", "Niemcy"],
    ["de", "Deutschland"],
    ["es", "Alemania"],
    // The dataset has no French names yet, so French falls back to English.
    ["fr", "Germany"],
  ])("shows the country name for the %s locale", async (language, name) => {
    mockNavigate.mockClear();
    await act(async () => {
      await i18n.changeLanguage(language);
    });
    const { getAllByText, getByRole, queryByText } = renderScreen(germany);
    await act(async () => {});

    // Header name.
    expect(getAllByText(name)).toHaveLength(1);
    // The bundled facts are English only: the card shows in English and nowhere else.
    expect(queryByText(i18n.t("didYouKnow")) !== null).toBe(language === "en");

    // The short visible label matches the Map tab too, so press by the full phrase.
    fireEvent.press(getByRole("button", { name: i18n.t("showOnMap") }));

    expect(mockNavigate).toHaveBeenCalledWith(
      "Map",
      expect.objectContaining({ countryName: name }),
    );
  });
});

const germanyFixture = countries.find((c) => c.code === "DE")!;
// A country the data has no "did you know" fact for.
const withoutFact = countries.find(
  (c) => !(historicalFactsData.facts as Record<string, string[]>)[c.code] && c.population > 0,
)!;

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

// The ambient ScreenBackground also loops (withRepeat reverse=false); the flag float is the
// only reversing loop. In the flag tests withRepeat(reverse=true) returns FLOAT_LOOP, so the
// float's shared value is the one that was assigned it.
const FLOAT_LOOP = "float-loop";
const floatLoops = () =>
  (withRepeat as jest.Mock).mock.calls.filter(([, count, reverse]) => count === -1 && reverse);
const floatValue = () =>
  (useSharedValue as jest.Mock).mock.results
    .map((r) => r.value as { value: unknown })
    .find((v) => v.value === FLOAT_LOOP);

describe("CountryDetailsScreen header", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it("shows name, region pill, official name and capital in the header", async () => {
    const { getByTestId, getByText } = renderScreen(germanyFixture);
    await act(async () => {});

    expect(getByTestId("country-header-name").props.children).toBe("Germany");
    expect(getByText("Europe")).toBeTruthy();
    expect(getByText("Federal Republic of Germany · Berlin")).toBeTruthy();
  });

  it("never truncates the name and has no fixed height, so it can wrap and grow", async () => {
    const { getByTestId } = renderScreen(germanyFixture);
    await act(async () => {});

    const name = getByTestId("country-header-name");
    expect(name.props.numberOfLines).toBeUndefined();
    expect(name.props.allowFontScaling).not.toBe(false);
    const container = StyleSheet.flatten(getByTestId("country-header").props.style);
    expect(container.height).toBeUndefined();
    expect(container.maxHeight).toBeUndefined();
  });

  it("omits the subtitle parts the data lacks instead of printing undefined", async () => {
    const bare = { ...germanyFixture, capital: undefined } as unknown as Country;
    const { queryByText } = renderScreen(bare);
    await act(async () => {});

    expect(queryByText(/undefined/)).toBeNull();
    expect(queryByText("Federal Republic of Germany")).toBeTruthy();
  });

  describe.each([
    ["light", lightTheme],
    ["dark", darkTheme],
  ])("%s theme gradient (D3)", (mode, theme) => {
    it("uses the same region gradient and scrim as the country card", async () => {
      await AsyncStorage.setItem("app_theme_preference", mode);
      const { getByTestId, UNSAFE_getAllByType } = renderScreen(germanyFixture);
      await act(async () => {});
      const scrim = StyleSheet.flatten(getByTestId("country-header-scrim").props.style);
      expect(scrim.backgroundColor).toBe(theme.hero.scrim);
      const gradient = UNSAFE_getAllByType(LinearGradient).find(
        (g) => g.props.colors === theme.regionGradients.Europe,
      );
      expect(gradient).toBeTruthy();
    });

    it.each(Object.entries(theme.regionGradients))(
      "keeps white text >= 4.5:1 on the %s header gradient under the scrim",
      (_region, stops) => {
        for (const stop of stops) {
          const surface = over(parse(theme.hero.scrim), parse(stop));
          expect(ratio(parse(theme.colors.onAccent), surface)).toBeGreaterThanOrEqual(4.5);
        }
      },
    );
  });

  it("falls back to the default gradient for regions without one", async () => {
    const polar = { ...germanyFixture, region: "Polar" } as Country;
    const { UNSAFE_getAllByType, getByText } = renderScreen(polar);
    await act(async () => {});

    const defaults = [lightTheme.regionGradients.default, darkTheme.regionGradients.default];
    expect(UNSAFE_getAllByType(LinearGradient).some((g) => defaults.includes(g.props.colors))).toBe(
      true,
    );
    // A region without a translation shows its raw name.
    expect(getByText("Polar")).toBeTruthy();
  });

  describe("favorite heart in the header", () => {
    it("meets the touch target and exposes its state", async () => {
      const { getByTestId } = renderScreen();
      await act(async () => {});
      const heart = getByTestId("favorite-btn");
      const style = StyleSheet.flatten(heart.props.style);
      expect(style.minWidth).toBeGreaterThanOrEqual(48);
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
      expect(heart.props.accessibilityRole).toBe("button");
      expect(heart.props.accessibilityLabel).toBe("Add to favorites");
    });

    it("a double tap in one tick ends where it started (no stale-state race)", async () => {
      const { getByTestId } = renderScreen();
      await act(async () => {});

      const multiSet = AsyncStorage.multiSet as jest.Mock;
      multiSet.mockClear();
      await act(async () => {
        fireEvent.press(getByTestId("favorite-btn"));
        fireEvent.press(getByTestId("favorite-btn"));
      });

      expect(getByTestId("favorite-btn").props.accessibilityLabel).toBe("Add to favorites");
      const writes = multiSet.mock.calls
        .flatMap(([pairs]) => pairs as Array<[string, string]>)
        .filter(([key]) => key === "worldexplorer_favorites");
      expect(writes.map(([, value]) => value)).toEqual([
        JSON.stringify([mockCountry.code]),
        JSON.stringify([]),
      ]);
    });
  });

  describe("flag float (the only loop)", () => {
    // The shared Reanimated mock returns a new object per render, which would re-run the
    // loop effect on every render; the real hook returns a stable one.
    const originalSharedValue = (useSharedValue as jest.Mock).getMockImplementation();
    const originalRepeat = (withRepeat as jest.Mock).getMockImplementation();
    beforeEach(() => {
      (withRepeat as jest.Mock).mockImplementation((anim, _count, reverse) =>
        reverse ? FLOAT_LOOP : anim,
      );
      (useSharedValue as jest.Mock).mockImplementation(
        (initial: number) => React.useRef({ value: initial }).current,
      );
    });
    afterEach(() => {
      (useSharedValue as jest.Mock).mockImplementation(originalSharedValue);
      (withRepeat as jest.Mock).mockImplementation(originalRepeat);
    });

    it("loops once while the screen is focused", async () => {
      renderScreen(mockCountry, {}, makeNavigation(true).navigation);
      await act(async () => {});
      expect(floatLoops()).toHaveLength(1);
    });

    it("pauses on blur, resumes on focus, and stops on unmount", async () => {
      const { navigation, emit } = makeNavigation(true);
      const { unmount } = renderScreen(mockCountry, {}, navigation);
      await act(async () => {});
      const float = floatValue()!;
      expect(float).toBeDefined();
      (cancelAnimation as jest.Mock).mockClear();

      emit("blur");
      expect(cancelAnimation).toHaveBeenCalledWith(float);
      expect(float.value).toBe(0);
      emit("focus");
      expect(floatLoops()).toHaveLength(2);

      (cancelAnimation as jest.Mock).mockClear();
      unmount();
      expect(cancelAnimation).toHaveBeenCalledWith(float);
    });

    it("does not start on an unfocused screen", async () => {
      renderScreen(mockCountry, {}, makeNavigation(false).navigation);
      await act(async () => {});
      expect(floatLoops()).toHaveLength(0);
    });

    it("has no loop under reduced motion, with all content still shown", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const { getByTestId, getByText } = renderScreen(germanyFixture);
      await act(async () => {});

      expect(floatLoops()).toHaveLength(0);
      expect(getByTestId("country-header-name")).toBeTruthy();
      expect(getByText("Berlin")).toBeTruthy();
      expect(getByTestId("population-bar")).toBeTruthy();
    });

    it("moves the flag up and back with the shared value", async () => {
      renderScreen(mockCountry, {}, makeNavigation(true).navigation);
      await act(async () => {});
      expect(withTiming).toHaveBeenCalledWith(
        expect.any(Number),
        expect.objectContaining({ duration: 2500 }),
      );
      const float = floatValue()!;
      (float as { value: unknown }).value = -3;
      const styles = (useAnimatedStyle as jest.Mock).mock.calls.map(([fn]) => fn());
      expect(styles.some((st) => st.transform?.[0]?.translateY === -3)).toBe(true);
    });
  });
});

describe("CountryDetailsScreen info tab", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it("shows capital, currency, languages and area tiles from the data", async () => {
    const { getByLabelText } = renderScreen(germanyFixture);
    await act(async () => {});

    expect(getByLabelText("Capital: Berlin")).toBeTruthy();
    expect(getByLabelText(`Currency: ${germanyFixture.currencies.join(", ")}`)).toBeTruthy();
    expect(getByLabelText(`Languages: ${germanyFixture.languages.join(", ")}`)).toBeTruthy();
    expect(getByLabelText(/^Area: .*km²$/)).toBeTruthy();
  });

  it("omits tiles for missing optional fields and never prints undefined", async () => {
    const sparse = {
      ...germanyFixture,
      currencies: undefined,
      languages: [],
      area: undefined,
      capital: undefined,
    } as unknown as Country;
    const { queryByLabelText, queryByText } = renderScreen(sparse);
    await act(async () => {});

    expect(queryByLabelText(/^Currency:/)).toBeNull();
    expect(queryByLabelText(/^Languages:/)).toBeNull();
    expect(queryByLabelText(/^Area:/)).toBeNull();
    expect(queryByLabelText(/^Capital:/)).toBeNull();
    expect(queryByText(/undefined|null|NaN/)).toBeNull();
  });

  it("shows the statistics as the same tiles as the info tab", async () => {
    const { getByRole, getByLabelText } = renderScreen(germanyFixture);
    await act(async () => {});

    fireEvent.press(getByRole("tab", { name: "Stats" }));

    expect(getByLabelText(`Region: ${germanyFixture.region}`)).toBeTruthy();
    expect(getByLabelText(/^Time ?zones: /i)).toBeTruthy();
  });

  it("says there is no data instead of a blank borders tile for an island", async () => {
    const island = { ...germanyFixture, borders: [] } as unknown as Country;
    const { getByRole, getByLabelText } = renderScreen(island);
    await act(async () => {});

    fireEvent.press(getByRole("tab", { name: "Stats" }));

    expect(getByLabelText("Borders: No data")).toBeTruthy();
  });

  it.each([0, undefined])("hides the population bar when population is %s", async (population) => {
    const country = { ...germanyFixture, population } as unknown as Country;
    const { queryByTestId } = renderScreen(country);
    await act(async () => {});

    expect(queryByTestId("population-bar")).toBeNull();
  });

  it("shows the population bar with the share of the world population", async () => {
    const { getByTestId } = renderScreen(germanyFixture);
    await act(async () => {});

    expect(getByTestId("population-bar").props.accessibilityLabel).toMatch(
      /^Population: .*≈ .* % of world population$/,
    );
  });

  it("shows the first bundled fact for the country as 'Did you know?'", async () => {
    const { getByText } = renderScreen(germanyFixture);
    await act(async () => {});

    const facts = (historicalFactsData.facts as Record<string, string[]>)[germanyFixture.code];
    expect(getByText("Did you know?")).toBeTruthy();
    expect(getByText(facts[0])).toBeTruthy();
  });

  it("hides 'Did you know?' when the data has no fact for the country", async () => {
    const { queryByText, queryByTestId } = renderScreen(withoutFact);
    await act(async () => {});

    expect(queryByTestId("did-you-know")).toBeNull();
    expect(queryByText("Did you know?")).toBeNull();
  });

  it("opens the comparison with this country", async () => {
    mockNavigate.mockClear();
    const { getByTestId, getByLabelText } = renderScreen(germanyFixture);
    await act(async () => {});

    const compare = getByLabelText("Compare Germany");
    expect(compare.props.accessibilityRole).toBe("button");
    // An icon button next to the favourite heart, not a call-to-action.
    const header = within(getByTestId("country-header"));
    expect(header.getByTestId("favorite-btn")).toBeTruthy();
    const button = header.getByTestId("compare-btn");
    const size = StyleSheet.flatten(button.props.style);
    expect(size.minWidth).toBeGreaterThanOrEqual(48);
    expect(size.minHeight).toBeGreaterThanOrEqual(48);
    fireEvent.press(button);

    expect(mockNavigate).toHaveBeenCalledWith("Comparison", { initialCountries: [germanyFixture] });
  });

  it("switches tabs and hides the info content on other tabs", async () => {
    const { getByRole, queryByTestId } = renderScreen(germanyFixture);
    await act(async () => {});
    const display = () =>
      StyleSheet.flatten(queryByTestId("info-tab", { includeHiddenElements: true })!.props.style)
        ?.display;
    expect(display()).toBeUndefined();

    fireEvent.press(getByRole("tab", { name: "Stats" }));
    expect(display()).toBe("none");

    fireEvent.press(getByRole("tab", { name: "Info" }));
    expect(display()).toBeUndefined();
  });

  it("gives every tab a 48dp target and lets the tab row wrap at large font scales", async () => {
    const { getByRole } = renderScreen(germanyFixture);
    await act(async () => {});

    const tab = StyleSheet.flatten(getByRole("tab", { name: "Stats" }).props.style);
    expect(tab.minHeight).toBeGreaterThanOrEqual(48);
    expect(tab.height).toBeUndefined();
    expect(
      getStyles(lightTheme as unknown as Parameters<typeof getStyles>[0]).countryTabRow.flexWrap,
    ).toBe("wrap");
  });
});

describe("CountryDetailsScreen fix round 1", () => {
  const originalSharedValue = (useSharedValue as jest.Mock).getMockImplementation();
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
    // Stable per-component shared value, as the real hook returns.
    (useSharedValue as jest.Mock).mockImplementation(
      (initial: number) => React.useRef({ value: initial }).current,
    );
  });
  afterEach(async () => {
    // Unmount first: a late re-render must not see the restored (non-stable) mock.
    cleanup();
    (useSharedValue as jest.Mock).mockImplementation(originalSharedValue);
    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  it("shows the English-only fact in English and hides the card in other languages", async () => {
    const en = renderScreen(germanyFixture);
    await act(async () => {});
    expect(en.queryByTestId("did-you-know")).toBeTruthy();
    en.unmount();

    await act(async () => {
      await i18n.changeLanguage("pl");
    });
    const pl = renderScreen(germanyFixture);
    await act(async () => {});
    expect(pl.queryByTestId("did-you-know")).toBeNull();
  });

  it.each([Infinity, NaN, -3])(
    "renders no population block for population %s",
    async (population) => {
      const country = { ...germanyFixture, population } as unknown as Country;
      const { queryByTestId } = renderScreen(country);
      await act(async () => {});
      expect(queryByTestId("population-bar")).toBeNull();
      expect(queryByTestId("population-block")).toBeNull();
    },
  );

  it.each([
    ["Polar", "pl", "Polarny"],
    ["Antarctic", "de", "Antarktis"],
    ["Antarctic Ocean", "fr", "Océan Austral"],
    ["Antarctic Ocean", "en", "Antarctic Ocean"],
  ])("localizes the %s region pill (%s)", async (region, language, label) => {
    await act(async () => {
      await i18n.changeLanguage(language);
    });
    const { getByText } = renderScreen({ ...germanyFixture, region } as Country);
    await act(async () => {});
    expect(getByText(label)).toBeTruthy();
  });

  it("plays the population fill once per visit, not on every return to the Info tab", async () => {
    const fills = () =>
      (withTiming as jest.Mock).mock.calls.filter(([, cfg]) => cfg?.duration === 1200).length;
    const { getByRole } = renderScreen(germanyFixture);
    await act(async () => {});
    expect(fills()).toBe(1);

    fireEvent.press(getByRole("tab", { name: "Stats" }));
    fireEvent.press(getByRole("tab", { name: "Info" }));
    expect(fills()).toBe(1);
  });

  it("drops the previous country's facts when the country changes", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    (fetchHistoricalFacts as jest.Mock)
      .mockResolvedValueOnce(["Fact of Germany"])
      .mockReturnValueOnce(new Promise(() => undefined));
    const view = render(buildTree(germanyFixture));
    await act(async () => {});
    fireEvent.press(view.getByText("Facts"));
    expect(view.getByText("Fact of Germany")).toBeTruthy();

    view.rerender(buildTree(countries.find((c) => c.code === "FR")!));
    await act(async () => {});

    expect(view.queryByText("Fact of Germany")).toBeNull();
  });
});

describe("CountryDetailsScreen interaction gaps", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it("gives every interactive element a role and a non-empty label", async () => {
    const { getAllByRole } = renderScreen(germanyFixture);
    await act(async () => {});

    const buttons = getAllByRole("button");
    expect(buttons.map((b) => b.props.accessibilityLabel)).toEqual(
      expect.arrayContaining([
        "Go back",
        "Open settings",
        "Add to favorites",
        "Test Your Knowledge",
        "Show on map",
        "Compare Germany",
      ]),
    );
    buttons.forEach((b) => expect(String(b.props.accessibilityLabel).trim()).not.toBe(""));
    expect(getAllByRole("tab").map((t) => t.props.accessibilityLabel)).toEqual([
      "Info",
      "Stats",
      "Map",
      "Facts",
    ]);
  });

  it("opens settings from the top bar", async () => {
    const { getByLabelText } = renderScreen(germanyFixture);
    await act(async () => {});

    fireEvent.press(getByLabelText("Open settings"));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("Settings");
  });

  it("opens the map with this country's coordinates, name and data", async () => {
    const { getByLabelText } = renderScreen(germanyFixture);
    await act(async () => {});

    fireEvent.press(getByLabelText("Show on map"));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("Map", {
      latitude: germanyFixture.lat,
      longitude: germanyFixture.lng,
      countryName: "Germany",
      country: germanyFixture,
    });
  });

  it("falls back to 0,0 for a country without coordinates instead of NaN", async () => {
    const noCoords = { ...germanyFixture, lat: undefined, lng: undefined } as unknown as Country;
    const { getByLabelText } = renderScreen(noCoords);
    await act(async () => {});

    fireEvent.press(getByLabelText("Show on map"));

    expect(mockNavigate).toHaveBeenCalledWith(
      "Map",
      expect.objectContaining({ latitude: 0, longitude: 0 }),
    );
  });

  it("starts on Info and selects exactly the pressed tab", async () => {
    const { getAllByRole, getByRole } = renderScreen(germanyFixture);
    await act(async () => {});
    const selected = () =>
      getAllByRole("tab")
        .filter((t) => t.props.accessibilityState?.selected)
        .map((t) => t.props.accessibilityLabel);

    expect(selected()).toEqual(["Info"]);
    for (const name of ["Stats", "Map", "Facts", "Info"]) {
      fireEvent.press(getByRole("tab", { name }));
      expect(selected()).toEqual([name]);
    }
  });

  it("adds and removes the favorite with the heart, flipping its label each time", async () => {
    const { getByTestId } = renderScreen(germanyFixture);
    await act(async () => {});
    const label = () => getByTestId("favorite-btn").props.accessibilityLabel;
    expect(label()).toBe("Add to favorites");

    await act(async () => {
      fireEvent.press(getByTestId("favorite-btn"));
    });
    expect(label()).toBe("Remove from favorites");

    await act(async () => {
      fireEvent.press(getByTestId("favorite-btn"));
    });
    expect(label()).toBe("Add to favorites");
  });

  it("shows 'No data' for missing stats instead of undefined", async () => {
    const sparse = {
      ...germanyFixture,
      subregion: undefined,
      area: undefined,
      timezones: undefined,
      borders: undefined,
    } as unknown as Country;
    const { getByRole, getAllByText, queryByText } = renderScreen(sparse);
    await act(async () => {});

    fireEvent.press(getByRole("tab", { name: "Stats" }));

    expect(getAllByText("No data")).toHaveLength(4);
    expect(queryByText(/undefined|NaN/)).toBeNull();
  });

  it("lists timezones and borders on the Stats tab", async () => {
    const country = {
      ...germanyFixture,
      timezones: ["UTC+01:00", "UTC+02:00"],
      borders: ["FRA", "POL"],
    } as Country;
    const { getByRole, getByText } = renderScreen(country);
    await act(async () => {});

    fireEvent.press(getByRole("tab", { name: "Stats" }));

    expect(getByText("UTC+01:00, UTC+02:00")).toBeTruthy();
    expect(getByText("FRA, POL")).toBeTruthy();
  });

  it("shows skeletons while facts load, then the empty message when there are none", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    let resolve: (facts: string[]) => void = () => undefined;
    (fetchHistoricalFacts as jest.Mock).mockReturnValueOnce(
      new Promise<string[]>((r) => {
        resolve = r;
      }),
    );
    const { getByRole, queryByText, getByTestId, queryByTestId } = renderScreen(germanyFixture);
    await act(async () => {});
    fireEvent.press(getByRole("tab", { name: "Facts" }));

    expect(getByTestId("facts-skeleton")).toBeTruthy();
    expect(queryByText("Available soon")).toBeNull();

    await act(async () => resolve([]));

    expect(queryByText("Available soon")).toBeTruthy();
    expect(queryByTestId("facts-skeleton")).toBeNull();
    expect(queryByTestId("empty-state-card")).toBeTruthy();
  });

  it("shows an error card with retry when facts fail to load, and recovers on retry", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    (fetchHistoricalFacts as jest.Mock)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(["Recovered fact"]);
    const { getByRole, queryByText, getByTestId, queryByTestId } = renderScreen(germanyFixture);
    await act(async () => {});
    fireEvent.press(getByRole("tab", { name: "Facts" }));

    expect(getByTestId("error-card")).toBeTruthy();
    expect(queryByText("Available soon")).toBeNull();

    await act(async () => {
      fireEvent.press(getByRole("button", { name: "Retry" }));
    });

    expect(queryByTestId("error-card")).toBeNull();
    expect(queryByText("Recovered fact")).toBeTruthy();
  });

  it("keeps the error card when the retry fails again", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    (fetchHistoricalFacts as jest.Mock)
      .mockRejectedValueOnce(new Error("offline"))
      .mockRejectedValueOnce(new Error("offline"));
    const { getByRole, getByTestId } = renderScreen(germanyFixture);
    await act(async () => {});
    fireEvent.press(getByRole("tab", { name: "Facts" }));
    await act(async () => {
      fireEvent.press(getByRole("button", { name: "Retry" }));
    });
    expect(fetchHistoricalFacts).toHaveBeenCalledTimes(2);
    expect(getByTestId("error-card")).toBeTruthy();
  });

  it("does not carry the error card over to a country that simply has no facts", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    (fetchHistoricalFacts as jest.Mock)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([]);
    const view = render(buildTree(germanyFixture));
    await act(async () => {});
    fireEvent.press(view.getByText("Facts"));
    expect(view.getByTestId("error-card")).toBeTruthy();

    view.rerender(buildTree(countries.find((c) => c.code === "FR")!));
    await act(async () => {});

    // A country without facts is "Available soon", not the previous country's failure.
    expect(view.queryByTestId("error-card")).toBeNull();
    expect(view.getByText("Available soon")).toBeTruthy();
  });

  it("ignores a retry that fails after the country changed", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    let rejectGermany: (error: Error) => void = () => undefined;
    (fetchHistoricalFacts as jest.Mock)
      .mockRejectedValueOnce(new Error("offline"))
      .mockReturnValueOnce(
        new Promise<string[]>((_, reject) => {
          rejectGermany = reject;
        }),
      )
      .mockResolvedValueOnce([]);
    const view = render(buildTree(germanyFixture));
    await act(async () => {});
    fireEvent.press(view.getByText("Facts"));
    await act(async () => {
      fireEvent.press(view.getByRole("button", { name: "Retry" }));
    });

    view.rerender(buildTree(countries.find((c) => c.code === "FR")!));
    await act(async () => {});
    expect(view.getByText("Available soon")).toBeTruthy();

    await act(async () => rejectGermany(new Error("still offline")));

    expect(view.getByText("Available soon")).toBeTruthy();
    expect(view.queryByTestId("error-card")).toBeNull();
    expect(fetchHistoricalFacts).toHaveBeenCalledTimes(3);
  });

  it("shows only the new country's facts when the old country's facts arrive late", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    let resolveGermany: (facts: string[]) => void = () => undefined;
    (fetchHistoricalFacts as jest.Mock)
      .mockReturnValueOnce(
        new Promise<string[]>((r) => {
          resolveGermany = r;
        }),
      )
      .mockResolvedValueOnce(["Fact of France"]);
    const view = render(buildTree(germanyFixture));
    await act(async () => {});
    fireEvent.press(view.getByText("Facts"));

    view.rerender(buildTree(countries.find((c) => c.code === "FR")!));
    await act(async () => {});
    expect(view.getByText("Fact of France")).toBeTruthy();

    await act(async () => resolveGermany(["Fact of Germany"]));

    expect(view.getByText("Fact of France")).toBeTruthy();
    expect(view.queryByText("Fact of Germany")).toBeNull();
  });

  it("does not throw when facts resolve after unmount", async () => {
    const { fetchHistoricalFacts } = jest.requireMock("../../utils/historicalFacts");
    let resolve: (facts: string[]) => void = () => undefined;
    (fetchHistoricalFacts as jest.Mock).mockReturnValueOnce(
      new Promise<string[]>((r) => {
        resolve = r;
      }),
    );
    const view = renderScreen(germanyFixture);
    await act(async () => {});
    view.unmount();
    await expect(act(async () => resolve(["late"]))).resolves.not.toThrow();
  });

  it("renders the same content with reduced motion on or off", async () => {
    const text = (root: ReturnType<typeof renderScreen>) =>
      JSON.stringify(root.toJSON(), (key, value) =>
        key === "style" || key === "entering" ? undefined : value,
      );
    (useReducedMotion as jest.Mock).mockReturnValue(false);
    const full = renderScreen(germanyFixture);
    await act(async () => {});
    const withMotion = text(full);
    full.unmount();

    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const reduced = renderScreen(germanyFixture);
    await act(async () => {});

    expect(text(reduced)).toBe(withMotion);
  });

  describe("filled button contrast", () => {
    afterEach(() => AsyncStorage.removeItem("app_theme_preference"));

    it.each([
      ["light", lightTheme],
      ["dark", darkTheme],
    ])("keeps filled button labels at 4.5:1 (%s)", async (mode, theme) => {
      await AsyncStorage.setItem("app_theme_preference", mode);
      const { getByRole, getAllByRole, getByText } = renderScreen(germanyFixture);
      await act(async () => {});
      const colorOf = (node: { props: { style?: unknown } }) =>
        StyleSheet.flatten(node.props.style as never) as {
          color?: string;
          backgroundColor?: string;
          opacity?: number;
        };

      const selectedTab = getAllByRole("tab").find(
        (tab) => tab.props.accessibilityState?.selected,
      )!;
      for (const [element, label] of [
        [getByRole("button", { name: i18n.t("testKnowledge") }), i18n.t("testShort")],
        [getByRole("button", { name: i18n.t("showOnMap") }), i18n.t("map")],
        [selectedTab, selectedTab.props.accessibilityLabel as string],
      ] as const) {
        const button = colorOf(element);
        const text = colorOf(within(element).getByText(label));
        // A translucent fill would wash the label out against the page.
        expect(button.opacity ?? 1).toBe(1);
        expect(ratio(parse(text.color!), parse(button.backgroundColor!))).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(button.backgroundColor).toBe(theme.colors.primaryFill);
      }
    });
  });

  it("goes back when the Back word itself is pressed, not only the arrow", async () => {
    const { getByText } = renderScreen(germanyFixture);
    await act(async () => {});
    mockGoBack.mockClear();

    fireEvent.press(getByText("Back"));
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it("gives the call-to-action buttons no fixed height so they grow with the font", () => {
    const styles = getStyles(lightTheme as unknown as Parameters<typeof getStyles>[0]);
    for (const key of ["button", "countryQuizButton", "countryMapButton"] as const) {
      const flat = StyleSheet.flatten(styles[key]) as ViewStyle;
      expect(flat.height).toBeUndefined();
      expect(flat.maxHeight).toBeUndefined();
    }
  });

  describe("CountryDetailsScreen touch targets and long stat values", () => {
    it.each(["Go back", "Open settings", "Add to favorites"])(
      "gives the %s button a 48dp target",
      async (label) => {
        const { getByLabelText } = renderScreen(germanyFixture);
        await act(async () => {});
        const style = StyleSheet.flatten(getByLabelText(label).props.style);
        expect(style.minWidth).toBeGreaterThanOrEqual(48);
        expect(style.minHeight).toBeGreaterThanOrEqual(48);
        expect(style.width).toBeUndefined();
        expect(style.height).toBeUndefined();
      },
    );

    it("shows long stat values in full on the Stats tab (no line clamp)", async () => {
      const long = Array.from({ length: 12 }, (_, i) => `UTC+${String(i).padStart(2, "0")}:00`);
      const country = { ...germanyFixture, timezones: long } as Country;
      const { getByText, getByRole } = renderScreen(country);
      await act(async () => {});
      fireEvent.press(getByRole("tab", { name: "Stats" }));

      const value = getByText(long.join(", "));
      expect(value.props.numberOfLines).toBeUndefined();
    });
  });
});

describe("CountryDetailsScreen ad banner", () => {
  // The nav bar is not shown on this route, so there is nothing to stay clear of.
  it("leaves no nav bar spacer below the ad", async () => {
    const { UNSAFE_getByType } = renderScreen();
    await act(async () => {});

    expect(UNSAFE_getByType("AdBanner" as never).props.bottomSpacing).toBe(0);
  });
});

describe("CountryDetailsScreen compare button label", () => {
  const germany = countries.find((country) => country.code === "DE")!;

  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  it.each([
    ["de", "Deutschland vergleichen"],
    ["pl", "Porównaj: Niemcy"],
  ])("reads in natural word order in %s", async (language, label) => {
    await act(async () => {
      await i18n.changeLanguage(language);
    });
    const { getByTestId } = renderScreen(germany);
    await act(async () => {});

    expect(getByTestId("compare-btn").props.accessibilityLabel).toBe(label);
  });
});

describe("CountryDetailsScreen action buttons", () => {
  it.each(["en", "es", "fr", "de", "pl"])(
    "sit side by side with an icon and a short label that may wrap (%s)",
    async (language) => {
      await act(async () => {
        await i18n.changeLanguage(language);
      });
      const { getByTestId, getByRole } = renderScreen();
      await act(async () => {});

      const section = StyleSheet.flatten(getByTestId("country-actions").props.style);
      expect(section.flexDirection).toBe("row");
      for (const [phrase, short] of [
        ["testKnowledge", "testShort"],
        ["showOnMap", "map"],
      ]) {
        const button = getByRole("button", { name: i18n.t(phrase) });
        expect(StyleSheet.flatten(button.props.style).flex).toBe(1);
        const label = within(button).getByText(i18n.t(short));
        expect(label.props.numberOfLines).toBeUndefined();
        // Icon above the label when both do not fit on one line (320 dp, large fonts).
        let content = label.parent;
        while (content && !StyleSheet.flatten(content.props.style)?.flexDirection) {
          content = content.parent;
        }
        expect(StyleSheet.flatten(content?.props.style).flexWrap).toBe("wrap");
      }
      await act(async () => {
        await i18n.changeLanguage("en");
      });
    },
  );

  it("are compact: 48dp minimum, small padding and gaps", async () => {
    const { getByLabelText, getByTestId, queryByText } = renderScreen();
    await act(async () => {});

    for (const label of ["Test Your Knowledge", "Show on map"]) {
      const style = StyleSheet.flatten(getByLabelText(label).props.style);
      expect(style.minHeight).toBe(48);
      expect(style.paddingVertical).toBeLessThanOrEqual(8);
      expect(style.marginBottom).toBe(0);
      expect(style.height).toBeUndefined();
    }
    const section = StyleSheet.flatten(getByTestId("country-actions").props.style);
    expect(section.gap).toBeLessThanOrEqual(8);
    // Compare moved to the header.
    expect(queryByText("Compare")).toBeNull();
  });
});
