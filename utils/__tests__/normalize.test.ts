import { normalizeSearchText } from "../normalize";
import { getCountryByCode, getSearchableCountryText } from "../countries";

describe("normalizeSearchText", () => {
  it("lowercases and strips diacritics", () => {
    expect(normalizeSearchText("Côte d'Ivoire")).toBe("cote d'ivoire");
    expect(normalizeSearchText("Curaçao")).toBe("curacao");
    expect(normalizeSearchText("ÅLAND Zürich")).toBe("aland zurich");
  });

  it("strips decomposed and precomposed accents alike", () => {
    expect(normalizeSearchText("e\u0301")).toBe("e");
    expect(normalizeSearchText("\u00e9")).toBe("e");
  });

  it("is case-insensitive for mixed case and capital Polish letters", () => {
    expect(normalizeSearchText("PoLaNd")).toBe("poland");
    expect(normalizeSearchText("\u0141")).toBe("l");
    expect(normalizeSearchText("\u0141\u00d3D\u0179 \u0142")).toBe("lodz l");
  });

  it("keeps whitespace as is, so callers decide whether to trim", () => {
    expect(normalizeSearchText("   ")).toBe("   ");
    expect(normalizeSearchText(" a  b ")).toBe(" a  b ");
  });

  it("is idempotent", () => {
    const once = normalizeSearchText("C\u00f4te d'Ivoire \u0141\u00d3D\u0179");
    expect(normalizeSearchText(once)).toBe(once);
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
  it("does not mutate the country it reads", () => {
    const ci = getCountryByCode("CI")!;
    const before = JSON.stringify(ci);
    getSearchableCountryText(ci);
    expect(JSON.stringify(ci)).toBe(before);
  });

  it("includes the capital and the Polish name in lowercase, unaccented form", () => {
    const pl = getCountryByCode("PL")!;
    const text = getSearchableCountryText(pl);
    expect(text).toContain("warsaw");
    expect(text).toBe(text.toLowerCase());
    expect(text).not.toMatch(/[\u0300-\u036f]/);
  });

  it("is normalized so an unaccented query finds an accented country", () => {
    const ci = getCountryByCode("CI")!;
    expect(getSearchableCountryText(ci)).toContain("cote d'ivoire");
  });
});
