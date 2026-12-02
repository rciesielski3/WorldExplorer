import { darkTheme, lightTheme, type ThemeColors } from "../../../theme/tokens";
import { AnswerState, getAnswerColors, getAnswerState } from "../answerColors";

type Rgba = [number, number, number, number];

const parse = (color: string): Rgba => {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (hex) {
    return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16), 1];
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(
    color,
  );
  if (!rgb) {
    throw new Error(`Unsupported color: ${color}`);
  }
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] ? Number(rgb[4]) : 1];
};

/** Alpha-composites `top` over an opaque `bottom`. */
const over = (top: Rgba, bottom: Rgba): Rgba => [
  top[0] * top[3] + bottom[0] * (1 - top[3]),
  top[1] * top[3] + bottom[1] * (1 - top[3]),
  top[2] * top[3] + bottom[2] * (1 - top[3]),
  1,
];

const luminance = ([r, g, b]: Rgba): number => {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

const ratio = (a: Rgba, b: Rgba): number => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

// The screen draws a world map behind a scrim that brings it close to
// `background`, so translucent fills are composited over that colour.
const THEMES: Array<[string, ThemeColors]> = [
  ["light", lightTheme.colors],
  ["dark", darkTheme.colors],
];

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

describe.each(THEMES)("quiz answer contrast (%s theme)", (_name, colors) => {
  const screen = parse(colors.background);

  describe.each(STATES)("%s", (state) => {
    const answer = getAnswerColors(colors, state);
    const fill = over(parse(answer.background), screen);
    const badge = over(parse(answer.badgeBackground), screen);

    it("label text meets 4.5:1", () => {
      expect(ratio(over(parse(answer.text), fill), fill)).toBeGreaterThanOrEqual(4.5);
    });

    it("letter badge text meets 4.5:1", () => {
      expect(ratio(over(parse(answer.badgeText), badge), badge)).toBeGreaterThanOrEqual(4.5);
    });

    // "other" options are inactive controls, which WCAG 1.4.11 exempts: their
    // outline is deliberately faint. Their text is still checked above.
    if (state !== "other") {
      it("outline meets 3:1 against the screen", () => {
        expect(ratio(over(parse(answer.border), screen), screen)).toBeGreaterThanOrEqual(3);
      });
    }
  });

  it.each(["successBg", "errorBg"] as const)("feedback text on %s meets 4.5:1", (tint) => {
    const panel = over(parse(colors[tint]), screen);
    expect(ratio(over(parse(colors.text), panel), panel)).toBeGreaterThanOrEqual(4.5);
  });

  // Glyphs on the breakdown cards of QuizResultsScreen.
  it.each(["successStrong", "errorStrong", "warningStrong"] as const)(
    "results icon on %s meets 3:1",
    (fillToken) => {
      expect(ratio(parse(colors.onAccent), parse(colors[fillToken]))).toBeGreaterThanOrEqual(3);
    },
  );
});
