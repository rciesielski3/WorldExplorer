import { getCountryByCode, getLocalizedCountryName, getLocalizedOfficialName } from "../countries";

describe("getLocalizedCountryName", () => {
  const germany = getCountryByCode("DE")!;

  it.each([
    ["en", "Germany"],
    ["pl", "Niemcy"],
    ["de", "Deutschland"],
    ["es", "Alemania"],
    ["pl-PL", "Niemcy"],
    // The dataset has no French names yet, so French falls back to English.
    ["fr", "Germany"],
  ])("returns the name for %s", (language, name) => {
    expect(getLocalizedCountryName(germany, language)).toBe(name);
  });
});

describe("getLocalizedOfficialName", () => {
  const germany = getCountryByCode("DE")!;

  it.each([
    ["en", "Federal Republic of Germany"],
    ["de", "Bundesrepublik Deutschland"],
    ["fr", "Federal Republic of Germany"],
  ])("returns the official name for %s with English fallback", (language, name) => {
    expect(getLocalizedOfficialName(germany, language)).toBe(name);
  });

  it("returns undefined when the data has no official name", () => {
    const bare = { ...germany, translations: { en: { name: "X" } } } as never;
    expect(getLocalizedOfficialName(bare, "en")).toBeUndefined();
  });
});
