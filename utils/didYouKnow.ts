import historicalFactsData from "../data/historicalFacts.json";

const FACTS: Record<string, string[] | undefined> = historicalFactsData.facts;

/** First bundled historical fact for the country, or null when the data has none. */
export function getDidYouKnow(countryCode: string): string | null {
  if (!Object.prototype.hasOwnProperty.call(FACTS, countryCode)) return null;
  const facts = FACTS[countryCode];
  if (!Array.isArray(facts)) return null;
  return facts.find((item) => typeof item === "string" && item.trim().length > 0) ?? null;
}
