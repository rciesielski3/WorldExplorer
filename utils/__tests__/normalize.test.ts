import { normalizeSearchText } from "../normalize";
import { getCountryByCode, getSearchableCountryText } from "../countries";

describe("normalizeSearchText", () => {
  it("lowercases and strips diacritics", () => {
    expect(normalizeSearchText("Côte d'Ivoire")).toBe("cote d'ivoire");
    expect(normalizeSearchText("Curaçao")).toBe("curacao");
    expect(normalizeSearchText("ÅLAND Zürich")).toBe("aland zurich");
  });

  it("strips decomposed and precomposed accents alike", () => {
    expect(normalizeSearchText("é")).toBe(normalizeSearchText("é"));
  });

  it("maps Polish letters without a combining mark to their base letter", () => {
    expect(normalizeSearchText("Łódź")).toBe("lodz");
  });

  it("leaves plain ASCII and the empty string unchanged", () => {
    expect(normalizeSearchText("poland")).toBe("poland");
    expect(normalizeSearchText("")).toBe("");
  });
});

describe("getSearchableCountryText", () => {
  it("is normalized so an unaccented query finds an accented country", () => {
    const ci = getCountryByCode("CI")!;
    expect(getSearchableCountryText(ci)).toContain("cote d'ivoire");
  });
});
