import { getCountryByCode, getLocalizedCountryName } from "../countries";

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
