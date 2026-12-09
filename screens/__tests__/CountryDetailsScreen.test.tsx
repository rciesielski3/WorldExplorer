import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, cleanup } from "@testing-library/react-native";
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

  it("should display the testKnowledge translation key", async () => {
    const { getByText } = renderScreen();

    await act(async () => {});

    expect(getByText("Test Your Knowledge")).toBeTruthy();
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
    const { getAllByText, getByText, queryByText } = renderScreen(germany);
    await act(async () => {});

    // Header name.
    expect(getAllByText(name)).toHaveLength(1);
    // The bundled facts are English only: the card shows in English and nowhere else.
    expect(queryByText(i18n.t("didYouKnow")) !== null).toBe(language === "en");

    fireEvent.press(getByText(i18n.t("showOnMap")));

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

      const setItem = jest.spyOn(AsyncStorage, "setItem");
      await act(async () => {
        fireEvent.press(getByTestId("favorite-btn"));
        fireEvent.press(getByTestId("favorite-btn"));
      });

      expect(getByTestId("favorite-btn").props.accessibilityLabel).toBe("Add to favorites");
      const writes = setItem.mock.calls.filter(([key]) => key === "worldexplorer_favorites");
      expect(writes.map(([, value]) => value)).toEqual([
        JSON.stringify([mockCountry.code]),
        JSON.stringify([]),
      ]);
      setItem.mockRestore();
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
    // WCAG 2.5.3: the visible text is part of the accessible name.
    expect(compare.props.accessibilityLabel).toContain("Compare");
    fireEvent.press(getByTestId("compare-btn"));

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
