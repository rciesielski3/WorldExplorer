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
        background: colors.successStrong,
        border: colors.successFill,
        text: colors.onAccent,
        badgeBackground: colors.successStrong,
        badgeText: colors.onAccent,
      };
    case "selectedWrong":
      // errorStrong alone is under 3:1 against the dark background, hence the outline.
      return {
        background: colors.errorStrong,
        border: colors.error,
        text: colors.onAccent,
        badgeBackground: colors.errorStrong,
        badgeText: colors.onAccent,
      };
    case "correct":
      return {
        background: colors.successBg,
        border: colors.successFill,
        text: colors.text,
        badgeBackground: colors.successStrong,
        badgeText: colors.onAccent,
      };
    case "other":
      return {
        background: colors.surfaceSubtle,
        border: colors.textTertiary,
        text: colors.textOnCardSecondary,
        badgeBackground: colors.surfaceSubtle,
        badgeText: colors.text,
      };
    default:
      return {
        background: colors.surface,
        border: colors.buttonStrong,
        text: colors.text,
        badgeBackground: colors.surfaceSubtle,
        badgeText: colors.text,
      };
  }
}
