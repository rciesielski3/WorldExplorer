/**
 * Common formatting utilities
 * Extracted to avoid duplication across screens
 */

/**
 * Format a number with locale support. Pass the app language so separators
 * follow the UI language and not the device default.
 */
export const formatNumber = (value: number | undefined, language?: string): string | null => {
  if (!Number.isFinite(value)) {
    return null;
  }

  return value?.toLocaleString(language) ?? null;
};

/**
 * Format population with M/K abbreviations
 */
export const formatPopulation = (
  population: number | undefined,
  language?: string,
): string | null => {
  if (!Number.isFinite(population)) {
    return null;
  }

  if (population! >= 1_000_000) {
    return `${Math.round(population! / 1_000_000)}M`;
  }

  if (population! >= 1_000) {
    return `${Math.round(population! / 1_000)}K`;
  }

  return population?.toLocaleString(language) ?? null;
};

/** Dataset footnote markers such as "[G]" or "[1]" that trail some currency codes. */
const FOOTNOTE_MARKER = /\s*\[[A-Za-z0-9]+\]/g;

/** Removes footnote markers from a dataset value ("TVD[G]" becomes "TVD"). */
export const stripFootnoteMarkers = (value: string): string =>
  value.replace(FOOTNOTE_MARKER, "").trim();

/**
 * Format currencies array into a comma-separated string, without footnote markers
 */
export const formatCurrencies = (currencies: string[] | undefined): string | null => {
  const cleaned = (currencies ?? []).map(stripFootnoteMarkers).filter(Boolean);
  if (!cleaned.length) {
    return null;
  }

  return cleaned.join(", ");
};

/**
 * Format languages array into a comma-separated string
 */
export const formatLanguages = (languages: string[] | undefined): string | null => {
  if (!languages?.length) {
    return null;
  }

  return languages.join(", ");
};
