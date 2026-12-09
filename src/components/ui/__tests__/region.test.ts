import { REGION_KEYS, getRegionGradient } from "../region";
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

  it("has an i18n key per region with a gradient of its own", () => {
    expect(Object.keys(REGION_KEYS)).toEqual(["Europe", "Asia", "Americas", "Africa", "Oceania"]);
  });
});
