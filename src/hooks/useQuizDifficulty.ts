import { useState } from "react";
import { Difficulty, Question, generateQuestionsByDifficulty } from "../../utils/quizDifficulty";
import { countries } from "../../utils/countries";
import { logger } from "../../utils/logger";

export interface UseQuizDifficultyReturn {
  selectedDifficulty: Difficulty;
  questions: Question[];
  /** True when the last `startQuiz` could not produce any question. */
  hasFailed: boolean;
  startQuiz: (difficulty: Difficulty, count?: number) => void;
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

  const startQuiz = (difficulty: Difficulty, count: number = 10) => {
    setSelectedDifficulty(difficulty);
    let generated: Question[] = [];
    try {
      generated = generateQuestionsByDifficulty(countries, difficulty, count);
      if (generated.length === 0) {
        logger.warn("Quiz question generation returned no questions", {
          context: "useQuizDifficulty",
          timestamp: new Date().toISOString(),
          metadata: { difficulty },
        });
      }
    } catch (error) {
      logger.error("Quiz question generation failed", {
        context: "useQuizDifficulty",
        timestamp: new Date().toISOString(),
        metadata: { difficulty, error: error instanceof Error ? error.message : String(error) },
      });
    }
    setHasFailed(generated.length === 0);
    setQuestions(generated);
  };

  const resetQuiz = () => {
    setHasFailed(false);
    setQuestions([]);
  };

  return { selectedDifficulty, questions, hasFailed, startQuiz, resetQuiz };
};
