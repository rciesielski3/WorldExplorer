import en from "../../../locales/en.json";
import de from "../../../locales/de.json";
import es from "../../../locales/es.json";
import fr from "../../../locales/fr.json";
import pl from "../../../locales/pl.json";

const KEYS = [
  "errorCode",
  "retrying",
  "retryAttempt",
  "errorGeneric",
  "comparisonEmptyTitle",
  "comparisonEmptyHint",
  "quizStatsEmptyTitle",
  "quizStatsEmptyHint",
  "pickerEmptyHint",
];
const PLACEHOLDERS: Record<string, string[]> = {
  errorCode: ["code"],
  retryAttempt: ["count", "max"],
};
const LOCALES: Record<string, Record<string, unknown>> = { en, de, es, fr, pl };

const placeholdersOf = (text: string) =>
  Array.from(text.matchAll(/{{\s*(\w+)\s*}}/g), (m) => m[1]).sort();

describe.each(Object.keys(LOCALES))("state keys in %s", (code) => {
  it.each(KEYS)("has a non-empty string for %s", (key) => {
    const value = LOCALES[code][key];
    expect(typeof value).toBe("string");
    expect((value as string).trim().length).toBeGreaterThan(0);
  });

  it.each(Object.keys(PLACEHOLDERS))("keeps the interpolation placeholders of %s", (key) => {
    expect(placeholdersOf(LOCALES[code][key] as string)).toEqual([...PLACEHOLDERS[key]].sort());
  });

  it("translates (not copies) the new texts outside English", () => {
    if (code === "en") return;
    expect(LOCALES[code].comparisonEmptyTitle).not.toBe(en.comparisonEmptyTitle);
    expect(LOCALES[code].quizStatsEmptyTitle).not.toBe(en.quizStatsEmptyTitle);
  });
});
