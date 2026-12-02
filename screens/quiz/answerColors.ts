import type { ThemeColors } from "../../theme/tokens";

export type AnswerState = "default" | "selectedCorrect" | "selectedWrong" | "correct" | "other";

export interface AnswerColors {
  background: string;
  border: string;
  text: string;
  badgeBackground: string;
  badgeText: string;
}

export function getAnswerState(
  option: string,
  answer: string,
  selectedAnswer: string | null,
): AnswerState {
  if (!selectedAnswer) {
    return "default";
  }
  if (option === selectedAnswer) {
    return option === answer ? "selectedCorrect" : "selectedWrong";
  }
  return option === answer ? "correct" : "other";
}

export function getAnswerColors(colors: ThemeColors, state: AnswerState): AnswerColors {
  switch (state) {
    case "selectedCorrect":
      return {
        background: colors.success,
        border: colors.success,
        text: colors.onAccent,
        badgeBackground: colors.success,
        badgeText: colors.onAccent,
      };
    case "selectedWrong":
      return {
        background: colors.error,
        border: colors.error,
        text: colors.onAccent,
        badgeBackground: colors.error,
        badgeText: colors.onAccent,
      };
    case "correct":
      return {
        background: colors.successBg,
        border: colors.success,
        text: colors.success,
        badgeBackground: colors.success,
        badgeText: colors.onAccent,
      };
    case "other":
      return {
        background: colors.surfaceSubtle,
        border: colors.textTertiary,
        text: colors.textTertiary,
        badgeBackground: colors.surfaceSubtle,
        badgeText: colors.text,
      };
    default:
      return {
        background: colors.surface,
        border: colors.primary,
        text: colors.text,
        badgeBackground: colors.surfaceSubtle,
        badgeText: colors.text,
      };
  }
}
