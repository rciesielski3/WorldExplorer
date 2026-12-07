import { AnswerState, getAnswerColors, getAnswerState } from "../answerColors";
import { THEMES, mapScreenColors, parse, ratio, worstRatio } from "../../../tests/contrast";

const STATES: AnswerState[] = ["default", "selectedCorrect", "selectedWrong", "correct", "other"];

describe("getAnswerState", () => {
  it.each([
    ["Paris", null, "default"],
    ["Paris", "Paris", "selectedCorrect"],
    ["Rome", "Rome", "selectedWrong"],
    ["Paris", "Rome", "correct"],
    ["Oslo", "Rome", "other"],
  ])("option %s with selection %s is %s", (option, selected, expected) => {
    expect(getAnswerState(option, "Paris", selected)).toBe(expected);
  });
});

describe.each(THEMES)("quiz answer contrast (%s theme)", (_name, theme) => {
  const { colors } = theme;
  const screens = mapScreenColors(theme);
  const worst = (foreground: string, fill?: string) => worstRatio(screens, foreground, fill);

  describe.each(STATES)("%s", (state) => {
    const answer = getAnswerColors(colors, state);

    it("label text meets 4.5:1", () => {
      expect(worst(answer.text, answer.background)).toBeGreaterThanOrEqual(4.5);
    });

    it("letter badge text meets 4.5:1", () => {
      expect(worst(answer.badgeText, answer.badgeBackground)).toBeGreaterThanOrEqual(4.5);
    });

    // "other" options are inactive controls, which WCAG 1.4.11 exempts: their
    // outline is deliberately faint. Their text is still checked above.
    if (state !== "other") {
      it("outline meets 3:1 against the screen", () => {
        expect(worst(answer.border)).toBeGreaterThanOrEqual(3);
      });
    }
  });

  it.each(["successBg", "errorBg"] as const)("feedback text on %s meets 4.5:1", (tint) => {
    expect(worst(colors.text, colors[tint])).toBeGreaterThanOrEqual(4.5);
  });

  // Glyphs on the breakdown cards of QuizResultsScreen.
  it.each(["successStrong", "errorStrong", "warningStrong"] as const)(
    "results icon on %s meets 3:1",
    (fillToken) => {
      expect(ratio(parse(colors.onAccent), parse(colors[fillToken]))).toBeGreaterThanOrEqual(3);
    },
  );
});
