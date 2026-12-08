import { Country } from "./countries";

export type Difficulty = "easy" | "medium" | "hard";

export const QUESTION_TYPES = [
  "capital",
  "country",
  "flag",
  "countryFlag",
  "currency",
  "language",
  "region",
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Language-independent data; the UI composes the sentence (see quizQuestionText). */
export interface QuestionParams {
  countryCode: string;
}

export interface Question {
  type: QuestionType;
  params: QuestionParams;
  options: string[];
  answer: string;
  difficulty: Difficulty;
}

/**
 * Shuffle an array using Fisher-Yates algorithm
 */
function shuffleArray<T>(array: T[], rng: () => number = Math.random): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Get the number of options based on difficulty
 */
function getOptionCount(difficulty: Difficulty): number {
  switch (difficulty) {
    case "easy":
      return 5;
    case "medium":
      return 4;
    case "hard":
      return 3;
    default:
      return 4;
  }
}

/**
 * Filter countries based on difficulty level
 */
function filterCountriesByDifficulty(countries: Country[], difficulty: Difficulty): Country[] {
  switch (difficulty) {
    case "easy":
      // Easy: All countries
      return countries;

    case "medium":
      // Medium: Exclude countries with population <= 1,000,000
      return countries.filter((country) => country.population > 1000000);

    case "hard":
      // Hard: Exclude top 20 most populous countries
      const sortedByPopulation = [...countries].sort((a, b) => b.population - a.population);
      const topPopulous = new Set(sortedByPopulation.slice(0, 20).map((c) => c.code));
      return countries.filter((country) => !topPopulous.has(country.code));

    default:
      return countries;
  }
}

/**
 * Flags (by country code) that cannot be told apart: identical images, or the
 * same design in shades or proportions nobody can be expected to recognise.
 */
export const SAME_FLAG_GROUPS: readonly (readonly string[])[] = [
  ["BV", "NO", "SJ"],
  ["FR", "MF"],
  ["UM", "US"],
  ["AU", "HM"],
  ["ID", "MC"],
  ["RO", "TD"],
];

/** Dataset languages that are, or include, one another under a different name. */
const SAME_LANGUAGE_GROUPS: readonly (readonly string[])[] = [
  ["Malay", "Malaysian"],
  ["Norwegian", "Norwegian Bokmål", "Norwegian Nynorsk"],
  ["Māori", "Cook Islands Māori"],
  ["Hindi", "Fiji Hindi"],
  ["Persian (Farsi)", "Tajik"],
];

/** The dataset spells the same far south in three ways, so none is a wrong option. */
const POLAR_REGIONS: readonly string[] = ["Polar", "Antarctic", "Antarctic Ocean"];

/*
 * Corrections by country code. They live here because data/countries.json is
 * regenerated every month, which would undo edits made there.
 */

/** Currencies in use besides the listed one. */
const UNLISTED_CURRENCIES: Record<string, readonly string[]> = {
  FK: ["GBP"],
  GI: ["GBP"],
  SH: ["GBP"],
  SZ: ["ZAR"],
};

/** Languages spoken besides the listed ones (Dari is a form of Persian). */
const UNLISTED_LANGUAGES: Record<string, readonly string[]> = {
  AF: ["Persian (Farsi)"],
};

/** Countries whose listed currency is wrong or ambiguous: it is not asked about. */
const UNRELIABLE_CURRENCY: readonly string[] = ["CU", "UM", "ZW"];

/** A value stands for its whole group. */
const groupKey = (groups: readonly (readonly string[])[]) => (value: string) =>
  groups.find((group) => group.includes(value))?.[0] ?? value;

const present = (values: string[]) => values.filter((value) => !!value?.trim());

interface AnswerReader {
  /** The country's values; the first one is the answer. */
  values: (country: Country) => string[];
  /** Values that must not be offered as wrong ones, besides `values`. */
  notWrong?: (country: Country) => readonly string[];
  /** Values with the same key count as one and the same option. */
  key?: (value: string) => string;
}

/**
 * How each generated question type reads its answer from the dataset.
 * To generate a new type, add its entry here.
 */
const ANSWER_READERS = {
  capital: {
    values: (country: Country) => present([country.capital]),
    // "Georgetown" and "George Town" would look like the same answer.
    key: (capital: string) => capital.replace(/[\s-]/g, "").toLowerCase(),
  },
  /** Options are country codes; the screen draws their flags. */
  countryFlag: {
    values: (country: Country) => [country.code],
    key: groupKey(SAME_FLAG_GROUPS),
  },
  currency: {
    // Some codes carry a footnote mark, e.g. "IMP[G]".
    values: (country: Country) =>
      present(country.currencies.map((code) => code.replace(/\[.*\]$/, ""))),
    notWrong: (country: Country) => UNLISTED_CURRENCIES[country.code] ?? [],
  },
  language: {
    values: (country: Country) => present(country.languages),
    notWrong: (country: Country) => UNLISTED_LANGUAGES[country.code] ?? [],
    key: groupKey(SAME_LANGUAGE_GROUPS),
  },
  region: {
    values: (country: Country) => present([country.region]),
    notWrong: () => POLAR_REGIONS,
  },
} satisfies Partial<Record<QuestionType, AnswerReader>>;

export type GeneratedQuestionType = keyof typeof ANSWER_READERS;

/**
 * Generate a single question about a country
 * @param country - Country being asked about
 * @param type - What is asked about it
 * @param pool - Countries the wrong options are drawn from
 * @param difficulty - Sets the number of options
 * @param rng - Random source returning [0, 1)
 */
export function generateQuestion(
  country: Country,
  type: GeneratedQuestionType,
  pool: Country[],
  difficulty: Difficulty,
  rng: () => number = Math.random,
): Question {
  const reader: AnswerReader = ANSWER_READERS[type];
  const ownValues = reader.values(country);
  const correctAnswer = ownValues[0];
  const optionCount = getOptionCount(difficulty);

  // Distractors: non-blank values, never one the country also has, and no two
  // alike (two countries may share a capital), shuffled so they differ.
  const key = reader.key ?? ((value: string) => value);
  const taken = new Set([...ownValues, ...(reader.notWrong?.(country) ?? [])].map(key));
  const candidates = [...new Set(pool.flatMap(reader.values))];
  const wrongOptions: string[] = [];
  for (const candidate of shuffleArray(candidates, rng)) {
    if (wrongOptions.length === optionCount - 1) break;
    if (!taken.has(key(candidate))) {
      taken.add(key(candidate));
      wrongOptions.push(candidate);
    }
  }

  // Combine correct answer with wrong options
  const options = shuffleArray([correctAnswer, ...wrongOptions], rng);

  return {
    type,
    params: { countryCode: country.code },
    options,
    answer: correctAnswer,
    difficulty,
  };
}

/**
 * Generate questions based on difficulty level
 * @param countries - List of all countries
 * @param difficulty - Difficulty level (easy, medium, hard)
 * @param count - Number of questions to generate
 * @param rng - Random source returning [0, 1); injectable for deterministic tests
 * @returns Array of questions
 */
export function generateQuestionsByDifficulty(
  countries: Country[],
  difficulty: Difficulty,
  count: number,
  rng: () => number = Math.random,
): Question[] {
  if (count <= 0) {
    return [];
  }

  // Territories without a capital (e.g. Antarctica, Bouvet Island) have an
  // empty capital string. They can't be asked about and an empty string must
  // never show up as an answer option, so drop them before anything else.
  const countriesWithCapital = countries.filter((country) => !!country.capital?.trim());

  // Filter countries based on difficulty
  const filteredCountries = filterCountriesByDifficulty(countriesWithCapital, difficulty);

  // If we don't have enough countries, return what we can
  const questionsToGenerate = Math.min(count, filteredCountries.length);

  // Shuffle countries to get random selection
  const shuffledCountries = shuffleArray(filteredCountries, rng);
  const selectedCountries = shuffledCountries.slice(0, questionsToGenerate);

  return selectedCountries.map((country) =>
    generateQuestion(country, "capital", filteredCountries, difficulty, rng),
  );
}

/** The order of the quiz about one country. */
const COUNTRY_QUIZ_TYPES: readonly GeneratedQuestionType[] = [
  "capital",
  "countryFlag",
  "currency",
  "language",
  "region",
];

/** A country quiz has no difficulty choice; "medium" means 4 options. */
export const COUNTRY_QUIZ_DIFFICULTY: Difficulty = "medium";

/**
 * Questions about one country, with wrong options taken from the others.
 * A question the dataset has no answer for is skipped (e.g. no capital).
 */
export function generateCountryQuestions(
  countryCode: string,
  countries: Country[],
  rng: () => number = Math.random,
): Question[] {
  const country = countries.find((candidate) => candidate.code === countryCode);
  if (!country) {
    return [];
  }

  return COUNTRY_QUIZ_TYPES.filter(
    (type) =>
      ANSWER_READERS[type].values(country).length > 0 &&
      !(type === "currency" && UNRELIABLE_CURRENCY.includes(country.code)),
  ).map((type) => generateQuestion(country, type, countries, COUNTRY_QUIZ_DIFFICULTY, rng));
}
