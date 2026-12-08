import type { TFunction } from "i18next";

import { getCountryByCode, getLocalizedCountryName } from "./countries";
import type { Question, QuestionType } from "./quizDifficulty";

/**
 * Presentation of each question type. A prompt may use {{country}} (localized
 * name) and {{capital}}. A label can reuse an existing noun key, as "capital"
 * does ("currency", "language" and "region" exist too).
 */
export const QUESTION_TYPE_UI: Record<
  QuestionType,
  { promptKey: string; labelKey: string; icon: string }
> = {
  capital: {
    promptKey: "quizCapital",
    labelKey: "capital",
    icon: "office-building-outline",
  },
  country: { promptKey: "quizCountryCapital", labelKey: "quizTypeCountry", icon: "earth" },
  flag: { promptKey: "quizFlagBelong", labelKey: "quizTypeFlag", icon: "flag-outline" },
  countryFlag: { promptKey: "quizCountryFlag", labelKey: "quizTypeFlag", icon: "flag-outline" },
  currency: { promptKey: "quizCurrency", labelKey: "currency", icon: "cash" },
  language: { promptKey: "quizLanguage", labelKey: "language", icon: "translate" },
  region: { promptKey: "quizRegion", labelKey: "region", icon: "map-marker-outline" },
};

export function getQuestionText(
  { type, params }: Pick<Question, "type" | "params">,
  t: TFunction,
  language: string,
): string {
  const country = getCountryByCode(params.countryCode);

  return t(QUESTION_TYPE_UI[type].promptKey, {
    country: country ? getLocalizedCountryName(country, language) : params.countryCode,
    capital: country?.capital ?? "",
  });
}
