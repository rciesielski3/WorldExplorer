import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useReducedMotion, withSpring } from "react-native-reanimated";
import { CountryCard } from "../CountryCard";
import { setHapticsEnabledFlag } from "../../../../utils/haptics";
import * as countriesUtils from "../../../../utils/countries";
import { getCountryByCode, type Country } from "../../../../utils/countries";
import * as formatters from "../../../../utils/formatters";
import { formatPopulation } from "../../../../utils/formatters";
import { commonTokens, motion } from "../../../../theme/tokens";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";
import { over, parse, ratio } from "../../../../tests/contrast";
import i18n from "../../../../i18n";

const poland = getCountryByCode("PL")!;
const LONG_NAME = "The Democratic Republic of Somewhere Far"; // 40 chars
const longCountry = {
  ...poland,
  translations: { ...poland.translations, en: { ...poland.translations.en, name: LONG_NAME } },
} as Country;

const handlers = () => ({
  onPress: jest.fn(),
  onToggleFavorite: jest.fn(),
  onCompare: jest.fn(),
});

const renderCard = (
  props: Partial<React.ComponentProps<typeof CountryCard>> = {},
  mode: "light" | "dark" = "light",
) => {
  const h = handlers();
  return renderWithTheme(
    <CountryCard country={poland} index={0} isFavorite={false} {...h} {...props} />,
    mode,
  ).then((view) => ({ ...view, ...h }));
};

describe("CountryCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  afterEach(() => {
    setHapticsEnabledFlag(true);
  });

  it("shows name, capital, region and population from the data only", async () => {
    const { getByText } = await renderCard();
    expect(getByText("Poland")).toBeTruthy();
    expect(
      getByText(`${poland.capital} · ${poland.region} · ${formatPopulation(poland.population)}`),
    ).toBeTruthy();
  });

  it("formats the population in the app language", async () => {
    const spy = jest.spyOn(formatters, "formatPopulation");
    await i18n.changeLanguage("de");
    try {
      await renderCard();
      expect(spy).toHaveBeenCalledWith(poland.population, "de");
      expect(spy).not.toHaveBeenCalledWith(poland.population, "en");
    } finally {
      await i18n.changeLanguage("en");
      spy.mockRestore();
    }
  });

  it("opens the country when the card body is pressed", async () => {
    const { getByTestId, onPress, onToggleFavorite, onCompare } = await renderCard();
    fireEvent.press(getByTestId("country-card-PL"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledWith(poland);
    expect(onToggleFavorite).not.toHaveBeenCalled();
    expect(onCompare).not.toHaveBeenCalled();
  });

  it("toggles the favorite without opening the country", async () => {
    const { getByTestId, onPress, onToggleFavorite } = await renderCard();
    fireEvent.press(getByTestId("favorite-PL"));
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onToggleFavorite).toHaveBeenCalledWith(poland);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("calls onCompare from the compare button without opening the country", async () => {
    const { getByTestId, onPress, onCompare } = await renderCard();
    fireEvent.press(getByTestId("compare-PL"));
    expect(onCompare).toHaveBeenCalledWith(poland);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("keeps the actions as siblings of the card button, never nested inside it", async () => {
    const { getByTestId } = await renderCard();
    const body = getByTestId("country-card-PL");
    expect(body.findAllByProps({ testID: "compare-PL" })).toHaveLength(0);
    expect(body.findAllByProps({ testID: "favorite-PL" })).toHaveLength(0);
  });

  it("labels every control and gives both actions a 48dp target", async () => {
    const { getByTestId } = await renderCard();
    expect(getByTestId("country-card-PL").props.accessibilityRole).toBe("button");
    expect(getByTestId("country-card-PL").props.accessibilityLabel).toContain("Poland");
    for (const id of ["compare-PL", "favorite-PL"]) {
      const node = getByTestId(id);
      expect(node.props.accessibilityRole).toBe("button");
      expect(node.props.accessibilityLabel).toContain("Poland");
      const style = StyleSheet.flatten(node.props.style);
      expect(style.minWidth).toBeGreaterThanOrEqual(commonTokens.touchTarget.minimum);
      expect(style.minHeight).toBeGreaterThanOrEqual(commonTokens.touchTarget.minimum);
    }
  });

  it("announces the favorite state and switches the label", async () => {
    const off = await renderCard({ isFavorite: false });
    expect(off.getByTestId("favorite-PL").props.accessibilityLabel).toBe("Add Poland to favorites");
    expect(off.getByTestId("favorite-PL").props.accessibilityState).toEqual({ selected: false });
    off.unmount();
    const on = await renderCard({ isFavorite: true });
    expect(on.getByTestId("favorite-PL").props.accessibilityLabel).toBe(
      "Remove Poland from favorites",
    );
    expect(on.getByTestId("favorite-PL").props.accessibilityState).toEqual({ selected: true });
  });

  it("fires a light haptic and a pop spring on toggle", async () => {
    const { getByTestId } = await renderCard();
    fireEvent.press(getByTestId("favorite-PL"));
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(withSpring).toHaveBeenCalledWith(1, motion.spring.pop);
  });

  it("skips the pop spring under reduced motion but still toggles", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const { getByTestId, onToggleFavorite } = await renderCard();
    fireEvent.press(getByTestId("favorite-PL"));
    expect(withSpring).not.toHaveBeenCalled();
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  it("skips the haptic when haptics are disabled but still springs and toggles", async () => {
    setHapticsEnabledFlag(false);
    const { getByTestId, onToggleFavorite } = await renderCard();
    fireEvent.press(getByTestId("favorite-PL"));
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(withSpring).toHaveBeenCalledWith(1, motion.spring.pop);
    expect(onToggleFavorite).toHaveBeenCalledWith(poland);
  });

  it("fires the haptic under reduced motion, only the spring is skipped", async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const { getByTestId } = await renderCard();
    fireEvent.press(getByTestId("favorite-PL"));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(withSpring).not.toHaveBeenCalled();
  });

  it("puts the capital, region and population into the card's accessibility label", async () => {
    const { getByTestId } = await renderCard();
    expect(getByTestId("country-card-PL").props.accessibilityLabel).toBe(
      `Poland, ${poland.capital}, ${poland.region}, ${formatPopulation(poland.population)}`,
    );
  });

  it("leaves no empty separators when the capital is missing", async () => {
    const noCapital = { ...poland, capital: "" } as Country;
    const { getByText, getByTestId } = await renderCard({ country: noCapital });
    expect(getByText(`${poland.region} · ${formatPopulation(poland.population)}`)).toBeTruthy();
    expect(getByTestId("country-card-PL").props.accessibilityLabel).not.toMatch(/,\s*,|,\s*$/);
  });

  it("keeps a lone last card at the width of a paired one", async () => {
    const { getByTestId } = await renderCard();
    const root = StyleSheet.flatten(getByTestId("country-card-root-PL").props.style);
    expect(root.flex).toBe(1);
    expect(root.maxWidth).toBe("50%");
  });

  describe("gradient and contrast (D3)", () => {
    it.each(MODES)("uses the region gradient from the %s theme tokens", async (mode) => {
      const { UNSAFE_getAllByType } = await renderCard({}, mode);
      const gradients = UNSAFE_getAllByType(LinearGradient);
      expect(gradients[0].props.colors).toEqual(themeFor(mode).regionGradients.Europe);
    });

    it("falls back to the default gradient for regions without one", async () => {
      const polar = { ...poland, region: "Polar" } as Country;
      const { UNSAFE_getAllByType } = await renderCard({ country: polar });
      expect(UNSAFE_getAllByType(LinearGradient)[0].props.colors).toEqual(
        themeFor("light").regionGradients.default,
      );
    });

    describe.each(MODES)("%s theme", (mode) => {
      const theme = themeFor(mode);
      it.each(Object.entries(theme.regionGradients))(
        "keeps white text >= 4.5:1 on the %s gradient under the scrim",
        (_region, stops) => {
          for (const stop of stops) {
            const surface = over(parse(theme.hero.scrim), parse(stop));
            expect(ratio(parse(theme.colors.onAccent), surface)).toBeGreaterThanOrEqual(4.5);
          }
        },
      );
    });

    it("draws the scrim between the gradient and the text", async () => {
      const { getByTestId } = await renderCard({}, "dark");
      const scrim = StyleSheet.flatten(getByTestId("country-card-scrim-PL").props.style);
      expect(scrim.backgroundColor).toBe(themeFor("dark").hero.scrim);
    });
  });

  describe("long names at large font scale", () => {
    it("never truncates the name and keeps it whole in the accessibility label", async () => {
      const { getByText, getByTestId } = await renderCard({ country: longCountry });
      const name = getByText(LONG_NAME);
      expect(name.props.numberOfLines).toBeUndefined();
      expect(name.props.allowFontScaling).not.toBe(false);
      expect(getByTestId("country-card-PL").props.accessibilityLabel).toContain(LONG_NAME);
    });

    it("lets the card grow with its text instead of fixing its height", async () => {
      const { getByTestId } = await renderCard({ country: longCountry });
      const card = StyleSheet.flatten(getByTestId("country-card-container-PL").props.style);
      expect(card.height).toBeUndefined();
      expect(card.maxHeight).toBeUndefined();
      expect(card.minHeight).toBeGreaterThan(0);
      const name = StyleSheet.flatten(getByTestId("country-card-name-PL").props.style);
      expect(name.height).toBeUndefined();
      expect(name.maxHeight).toBeUndefined();
      expect(name.flexShrink).toBe(1);
    });
  });

  describe("entering animation", () => {
    it("animates only the first screenful", async () => {
      const first = await renderCard({ index: 0 });
      expect(first.getByTestId("country-card-root-PL").props.entering).toBeDefined();
      first.unmount();
      const late = await renderCard({ index: 6 });
      expect(late.getByTestId("country-card-root-PL").props.entering).toBeUndefined();
    });

    it("animates the last card of the first screenful and not the one after it", async () => {
      const last = await renderCard({ index: 5 });
      expect(last.getByTestId("country-card-root-PL").props.entering).toBeDefined();
      last.unmount();
      const after = await renderCard({ index: 7 });
      expect(after.getByTestId("country-card-root-PL").props.entering).toBeUndefined();
    });

    it("does not animate under reduced motion", async () => {
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      const { getByTestId } = await renderCard({ index: 0 });
      expect(getByTestId("country-card-root-PL").props.entering).toBeUndefined();
    });
  });

  describe("memoization", () => {
    it("does not re-render when its parent re-renders with identical props", async () => {
      const spy = jest.spyOn(countriesUtils, "getLocalizedCountryName");
      const h = handlers();
      let bump: () => void = () => undefined;
      let favorite: () => void = () => undefined;
      const Host = () => {
        const [, setN] = React.useState(0);
        const [fav, setFav] = React.useState(false);
        bump = () => setN((n) => n + 1);
        favorite = () => setFav(true);
        return <CountryCard country={poland} index={0} isFavorite={fav} {...h} />;
      };
      await renderWithTheme(<Host />);
      spy.mockClear();
      act(() => bump());
      expect(spy).not.toHaveBeenCalled();
      act(() => favorite());
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });
  });
});
