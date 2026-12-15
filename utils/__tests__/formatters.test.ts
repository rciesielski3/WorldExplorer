import {
  stripFootnoteMarkers,
  formatCurrencies,
  formatNumber,
  formatPopulation,
} from "../formatters";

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
    expect(formatNumber(1234, "en")).toBe("1,234");
    expect(formatNumber(1234, "de")).toBe("1.234");
    expect(formatNumber(1234567, "en")).not.toBe(formatNumber(1234567, "de"));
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

describe("stripFootnoteMarkers", () => {
  it("removes trailing and inner markers", () => {
    expect(stripFootnoteMarkers("TVD[G]")).toBe("TVD");
    expect(stripFootnoteMarkers("GBP [1]")).toBe("GBP");
  });

  it("leaves plain and bracket-less text unchanged", () => {
    expect(stripFootnoteMarkers("EUR")).toBe("EUR");
    expect(stripFootnoteMarkers("Greek (modern)")).toBe("Greek (modern)");
  });
});
