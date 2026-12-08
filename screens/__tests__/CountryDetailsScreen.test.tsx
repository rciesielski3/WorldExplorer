import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import CountryDetailsScreen from "../CountryDetailsScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { countries } from "../../utils/countries";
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

const renderScreen = (country = mockCountry, params: { fromDailyChallenge?: boolean } = {}) =>
  render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <FavoritesProvider>
            <CountryDetailsScreen
              route={{ params: { country, ...params } } as any}
              navigation={
                { setOptions: jest.fn(), navigate: mockNavigate, goBack: mockGoBack } as any
              }
            />
          </FavoritesProvider>
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );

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
    const { getAllByText, getByText } = renderScreen(germany);
    await act(async () => {});

    // Hero image caption and header card.
    expect(getAllByText(name)).toHaveLength(2);
    expect(
      getByText(
        i18n.t("countryFactText", { country: name, region: germany.region, capital: "Berlin" }),
      ),
    ).toBeTruthy();

    fireEvent.press(getByText(i18n.t("showOnMap")));

    expect(mockNavigate).toHaveBeenCalledWith(
      "Map",
      expect.objectContaining({ countryName: name }),
    );
  });
});
