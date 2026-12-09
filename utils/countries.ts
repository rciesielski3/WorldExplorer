import countriesData from "../data/countries.json";
import { retryWithBackoffNamed } from "./retry";
import { normalizeSearchText } from "./normalize";

export type Country = (typeof countriesData.countries)[number];

export const countries = countriesData.countries;

/**
 * Fetch countries data with retry logic
 * This function loads countries from local storage and retries on failure
 */
export const fetchCountries = async () => {
  return retryWithBackoffNamed(async () => countries, "fetchCountries", {
    maxRetries: 3,
    baseDelay: 1000,
  });
};

export const getCountryByCode = (code: string) =>
  countries.find((country) => country.code === code || country.code3 === code);

const toDataLanguage = (language: string): "pl" | "de" | "es" | "en" =>
  language.startsWith("pl")
    ? "pl"
    : language.startsWith("de")
      ? "de"
      : language.startsWith("es")
        ? "es"
        : "en";

export const getLocalizedCountryName = (country: Country, language: string) => {
  const lang = toDataLanguage(language);

  return country.translations?.[lang]?.name ?? country.translations?.en?.name ?? country.code;
};

/** Official name in the UI language (English fallback); undefined when the data has none. */
export const getLocalizedOfficialName = (country: Country, language: string) => {
  const lang = toDataLanguage(language);

  return (
    country.translations?.[lang]?.officialName ||
    country.translations?.en?.officialName ||
    undefined
  );
};

export const getSearchableCountryText = (country: Country) =>
  normalizeSearchText(
    [
      country.translations?.en?.name,
      country.translations?.pl?.name,
      country.translations?.de?.name,
      country.translations?.es?.name,
      country.capital,
    ]
      .filter(Boolean)
      .join(" "),
  );
