import { formatCurrencies, formatNumber, formatPopulation } from "../formatters";

describe("formatCurrencies", () => {
  it("strips dataset footnote markers", () => {
    expect(formatCurrencies(["AUD", "TVD[G]", "IMP [1]"])).toBe("AUD, TVD, IMP");
  });

  it("leaves clean codes alone", () => {
    expect(formatCurrencies(["EUR", "USD"])).toBe("EUR, USD");
  });

  it("returns null for empty, missing or marker-only input", () => {
    expect(formatCurrencies([])).toBeNull();
    expect(formatCurrencies(undefined)).toBeNull();
    expect(formatCurrencies(["[G]"])).toBeNull();
  });
});

describe("formatNumber", () => {
  it("uses the separators of the given language", () => {
    expect(formatNumber(1234567, "en")).toBe("1,234,567");
    expect(formatNumber(1234567, "de")).toBe("1.234.567");
  });

  it("returns null for non-finite values", () => {
    expect(formatNumber(undefined, "en")).toBeNull();
    expect(formatNumber(NaN, "en")).toBeNull();
  });
});

describe("formatPopulation", () => {
  it("formats small values with the given language", () => {
    expect(formatPopulation(999, "en")).toBe("999");
  });

  it("abbreviates large values", () => {
    expect(formatPopulation(2_400_000, "pl")).toBe("2M");
  });
});
