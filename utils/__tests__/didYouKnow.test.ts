import { getDidYouKnow } from "../didYouKnow";
import historicalFactsData from "../../data/historicalFacts.json";

describe("getDidYouKnow", () => {
  it("returns the first bundled fact", () => {
    const facts = (historicalFactsData.facts as Record<string, string[]>).US;
    expect(getDidYouKnow("US")).toBe(facts[0]);
  });

  it("returns null for a country without facts and for unknown codes", () => {
    expect(getDidYouKnow("ZZ")).toBeNull();
    expect(getDidYouKnow("")).toBeNull();
  });

  it("does not resolve inherited object keys as countries", () => {
    expect(getDidYouKnow("constructor")).toBeNull();
    expect(getDidYouKnow("__proto__")).toBeNull();
  });
});
