import { useState } from "react";
import {
  COUNTRY_QUIZ_DIFFICULTY,
  Difficulty,
  Question,
  generateCountryQuestions,
  generateQuestionsByDifficulty,
} from "../../utils/quizDifficulty";
import { countries } from "../../utils/countries";
import { logger } from "../../utils/logger";

export interface UseQuizDifficultyReturn {
  selectedDifficulty: Difficulty;
  questions: Question[];
  /** True when the last `startQuiz` could not produce any question. */
  hasFailed: boolean;
  startQuiz: (difficulty: Difficulty, count?: number) => void;
  /** Generates the questions about one country. */
  startCountryQuiz: (countryCode: string) => void;
  /** Clears generated questions and the failure flag. */
  resetQuiz: () => void;
}

/**
 * Custom hook for managing quiz difficulty and question generation
 * @returns Object with selectedDifficulty, questions, and startQuiz function
 */
export const useQuizDifficulty = (): UseQuizDifficultyReturn => {
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>("medium");
  const [questions, setQuestions] = useState<Question[]>([]);

  const [hasFailed, setHasFailed] = useState(false);

  const publishQuestions = (
    generate: () => Question[],
    metadata: { difficulty: Difficulty; countryCode?: string },
  ) => {
    setSelectedDifficulty(metadata.difficulty);
    let generated: Question[] = [];
    try {
      generated = generate();
      if (generated.length === 0) {
        logger.warn("Quiz question generation returned no questions", {
          context: "useQuizDifficulty",
          timestamp: new Date().toISOString(),
          metadata,
        });
      }
    } catch (error) {
      logger.error("Quiz question generation failed", {
        context: "useQuizDifficulty",
        timestamp: new Date().toISOString(),
        metadata: { ...metadata, error: error instanceof Error ? error.message : String(error) },
      });
    }
    setHasFailed(generated.length === 0);
    setQuestions(generated);
  };

  const startQuiz = (difficulty: Difficulty, count: number = 10) => {
    publishQuestions(() => generateQuestionsByDifficulty(countries, difficulty, count), {
      difficulty,
    });
  };

  const startCountryQuiz = (countryCode: string) => {
    publishQuestions(() => generateCountryQuestions(countryCode, countries), {
      difficulty: COUNTRY_QUIZ_DIFFICULTY,
      countryCode,
    });
  };

  const resetQuiz = () => {
    setHasFailed(false);
    setQuestions([]);
  };

  return { selectedDifficulty, questions, hasFailed, startQuiz, startCountryQuiz, resetQuiz };
};
