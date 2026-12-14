import type { Country } from "../utils/countries";
import type { Question } from "../utils/quizDifficulty";

/** A question as the quiz screen holds it, before or after it is answered. */
export type QuizQuestion = Omit<Question, "difficulty"> & {
  difficulty?: Question["difficulty"];
  selectedAnswer?: string;
  isCorrect?: boolean;
};

export interface QuizResultsParams {
  score: number;
  questions: Array<{ answer: string; selectedAnswer?: string }>;
  /** Set after a quiz about one country, so "Play Again" repeats it. */
  countryQuiz?: string;
  /** The run beat every earlier one: the results celebrate it whatever the score. */
  isNewBest?: boolean;
}

export type RootStackParamList = {
  Home: undefined;
  /** `region` preselects that filter chip (set by the Home continent tiles). */
  Explore: { region?: string } | undefined;
  Map:
    | {
        latitude: number;
        longitude: number;
        countryName: string;
        country: Country;
      }
    | undefined;
  /**
   * `countryQuiz` is a country code and starts the quiz about that country;
   * `practiceQuestions` replays the given questions. Otherwise the user picks
   * a difficulty (`country` is not read).
   */
  Quiz: { countryQuiz?: string; practiceQuestions?: QuizQuestion[]; country?: Country } | undefined;
  /** Only the Home daily country hero sets `fromDailyChallenge`. */
  CountryDetails: { country: Country; fromDailyChallenge?: boolean };
  Settings: undefined;
  QuizResults: QuizResultsParams;
  Comparison: { initialCountries?: Country[] };
  Favorites: undefined;
  QuizStats: undefined;
};
