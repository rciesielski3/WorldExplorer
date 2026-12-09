/**
 * Lowercases and strips diacritics so "cote" matches "Côte d'Ivoire".
 * Apply to both the haystack and the query. Letters that have no combining
 * decomposition (Polish ł) are mapped explicitly.
 */
export const normalizeSearchText = (value: string): string =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/gi, "l").toLowerCase();
