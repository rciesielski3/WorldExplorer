import type { Country } from "../utils/countries";
import type { Difficulty } from "../utils/quizDifficulty";

export interface QuizResultsParams {
  score: number;
  questions: Array<{ answer: string; selectedAnswer?: string }>;
  difficulty?: Difficulty;
  timeTaken?: number;
  /** Set after a quiz about one country, so "Play Again" repeats it. */
  countryQuiz?: string;
}

export type RootStackParamList = {
  Home: undefined;
  Explore: undefined;
  Map:
    | {
        latitude: number;
        longitude: number;
        countryName: string;
        country: Country;
      }
    | undefined;
  /**
   * `countryQuiz` is a country code and starts the quiz about that country.
   * Otherwise the user picks a difficulty (`country` is not read).
   */
  Quiz: { countryQuiz: string } | { country: Country } | undefined;
  /** Only the daily challenge card sets `fromDailyChallenge`. */
  CountryDetails: { country: Country; fromDailyChallenge?: boolean };
  Settings: undefined;
  QuizResults: QuizResultsParams;
  Comparison: { initialCountries?: Country[] };
  Favorites: undefined;
  QuizStats: undefined;
};
