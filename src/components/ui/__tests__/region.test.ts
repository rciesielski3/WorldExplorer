import { REGION_KEYS, getRegionGradient } from "../region";
import { countries } from "../../../../utils/countries";
import en from "../../../../locales/en.json";
import pl from "../../../../locales/pl.json";
import de from "../../../../locales/de.json";
import es from "../../../../locales/es.json";
import fr from "../../../../locales/fr.json";
import { darkTheme, lightTheme } from "../../../../theme/tokens";

describe("getRegionGradient", () => {
  it.each([lightTheme, darkTheme])("returns the region gradient from the tokens", (theme) => {
    expect(getRegionGradient(theme, "Europe")).toBe(theme.regionGradients.Europe);
    expect(getRegionGradient(theme, "Oceania")).toBe(theme.regionGradients.Oceania);
  });

  it.each(["Polar", "Antarctic Ocean", "", undefined])(
    "falls back to the default gradient for %p",
    (region) => {
      expect(getRegionGradient(lightTheme, region)).toBe(lightTheme.regionGradients.default);
      expect(getRegionGradient(darkTheme, region)).toBe(darkTheme.regionGradients.default);
    },
  );

  it("has an i18n key for every region name in the data", () => {
    expect(Object.keys(REGION_KEYS)).toEqual([
      "Europe",
      "Asia",
      "Americas",
      "Africa",
      "Oceania",
      "Polar",
      "Antarctic",
      "Antarctic Ocean",
    ]);
  });

  it("translates every region used in the data in all five locales", () => {
    const regions = new Set(countries.map((c) => c.region));
    for (const region of regions) {
      const key = REGION_KEYS[region];
      expect(key).toBeDefined();
      for (const locale of [en, pl, de, es, fr] as Array<Record<string, string>>) {
        expect(locale[key]).toBeTruthy();
      }
    }
  });
});
