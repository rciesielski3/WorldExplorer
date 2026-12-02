import { Country } from "./countries";

export type Difficulty = "easy" | "medium" | "hard";

export const QUESTION_TYPES = ["capital", "country", "flag"] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Language-independent data; the UI composes the sentence (see quizQuestionText). */
export interface QuestionParams {
  countryCode: string;
}

export interface Question {
  type: QuestionType;
  params: QuestionParams;
  /** Key into FLAG_ASSETS, shown above a "flag" question. */
  flag?: string;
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
 * How each generated question type reads its answer from the dataset.
 * To generate a new type, add its entry here.
 */
const ANSWER_READERS = {
  capital: (country: Country) => country.capital,
} satisfies Partial<Record<QuestionType, (country: Country) => string>>;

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
  const readAnswer = ANSWER_READERS[type];
  const correctAnswer = readAnswer(country);
  const optionCount = getOptionCount(difficulty);

  // Distractors: unique non-blank values (two countries may share a capital),
  // never the correct answer, shuffled so they differ between questions.
  const candidates = [...new Set(pool.map(readAnswer))].filter(
    (value) => !!value?.trim() && value !== correctAnswer,
  );
  const wrongOptions = shuffleArray(candidates, rng).slice(0, optionCount - 1);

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
