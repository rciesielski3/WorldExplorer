import AsyncStorage from "@react-native-async-storage/async-storage";
import { db } from "../firebase-config";
import { collection, doc, getDoc } from "firebase/firestore";
import { logger } from "./logger";

export interface HistoricalFact {
  countryCode: string;
  facts: string[];
  lastUpdated: number;
}

const FACTS_CACHE_KEY = "worldexplorer_facts_cache";

/**
 * Facts for a country. Resolves with an empty list when the country simply has
 * none; rejects when they could not be loaded (fetch failed and nothing cached)
 * so callers can offer a retry instead of claiming there are no facts.
 */
export const fetchHistoricalFacts = async (countryCode: string): Promise<string[]> => {
  let fetchError: unknown = null;
  try {
    // Try Firebase first (if network available)
    const docRef = doc(db, "countries", countryCode, "facts", "data");
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return [];
    const facts: string[] = docSnap.data().facts || [];
    // Cache to AsyncStorage; a failing cache write must not hide fetched facts.
    await cacheFactsLocally(countryCode, facts).catch(() => undefined);
    return facts;
  } catch (error) {
    fetchError = error;
    logger.warn("Firebase facts fetch failed, falling back to cache", {
      context: "historicalFacts",
      timestamp: new Date().toISOString(),
      metadata: { countryCode },
    });
  }

  // Fall back to AsyncStorage cache
  try {
    const cached = await getFactsFromCache(countryCode);
    if (cached) return cached;
  } catch {
    // Unreadable cache: report the original fetch failure below.
  }
  logger.error("Failed to fetch historical facts", {
    context: "historicalFacts",
    timestamp: new Date().toISOString(),
    metadata: {
      countryCode,
      error: fetchError instanceof Error ? fetchError.message : String(fetchError),
    },
  });
  throw fetchError instanceof Error ? fetchError : new Error(String(fetchError));
};

const cacheFactsLocally = async (countryCode: string, facts: string[]): Promise<void> => {
  const cache = (await AsyncStorage.getItem(FACTS_CACHE_KEY)) || "{}";
  const parsed = JSON.parse(cache);
  parsed[countryCode] = {
    facts,
    cachedAt: Date.now(),
  };
  await AsyncStorage.setItem(FACTS_CACHE_KEY, JSON.stringify(parsed));
};

const getFactsFromCache = async (countryCode: string): Promise<string[] | null> => {
  const cache = (await AsyncStorage.getItem(FACTS_CACHE_KEY)) || "{}";
  const parsed = JSON.parse(cache);
  return parsed[countryCode]?.facts || null;
};

export const preloadAllFacts = async (countryCodes: string[]): Promise<void> => {
  for (const code of countryCodes) {
    // Preloading is best effort: one failing country must not stop the rest.
    await fetchHistoricalFacts(code).catch(() => undefined);
  }
};
