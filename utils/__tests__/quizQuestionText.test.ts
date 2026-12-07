import i18n from "../../i18n";
import de from "../../locales/de.json";
import en from "../../locales/en.json";
import es from "../../locales/es.json";
import fr from "../../locales/fr.json";
import pl from "../../locales/pl.json";
import { countries, getCountryByCode } from "../countries";
import { generateQuestion, QUESTION_TYPES } from "../quizDifficulty";
import { getQuestionText, QUESTION_TYPE_UI } from "../quizQuestionText";

const LOCALES: Record<string, Record<string, string>> = { en, es, fr, de, pl };
const placeholders = (text: string) => (text.match(/{{[^}]+}}/g) ?? []).sort();

afterAll(async () => {
  await i18n.changeLanguage("en");
});

describe("question type translations", () => {
  describe.each(Object.keys(LOCALES))("%s", (locale) => {
    it.each(QUESTION_TYPES)("has a prompt and a label for %s", (type) => {
      const { promptKey, labelKey } = QUESTION_TYPE_UI[type];

      expect(LOCALES[locale][promptKey]).toBeTruthy();
      expect(LOCALES[locale][labelKey]).toBeTruthy();
      expect(placeholders(LOCALES[locale][promptKey])).toEqual(placeholders(LOCALES.en[promptKey]));
    });
  });
});

describe("getQuestionText", () => {
  it.each([
    ["en", "What is the capital of Germany?"],
    ["es", "¿Cuál es la capital de Alemania?"],
    // The dataset has no French names: English is the accepted fallback.
    ["fr", "Quelle est la capitale du pays suivant : Germany ?"],
    ["de", "Was ist die Hauptstadt des Landes Deutschland?"],
    ["pl", "Jaka jest stolica kraju Niemcy?"],
  ])("composes a localized capital question in %s", async (language, expected) => {
    await i18n.changeLanguage(language);

    expect(
      getQuestionText({ type: "capital", params: { countryCode: "DE" } }, i18n.t, language),
    ).toBe(expected);
  });

  it("interpolates the capital for the reverse question", async () => {
    await i18n.changeLanguage("en");

    expect(getQuestionText({ type: "country", params: { countryCode: "DE" } }, i18n.t, "en")).toBe(
      "Which country has the capital Berlin?",
    );
  });

  it("does not name the country in a flag question", async () => {
    await i18n.changeLanguage("en");

    expect(getQuestionText({ type: "flag", params: { countryCode: "DE" } }, i18n.t, "en")).toBe(
      "Which country does this flag belong to?",
    );
  });

  it("falls back to the code for a country that is not in the dataset", async () => {
    await i18n.changeLanguage("en");

    expect(getQuestionText({ type: "capital", params: { countryCode: "ZZ" } }, i18n.t, "en")).toBe(
      "What is the capital of ZZ?",
    );
  });
});

describe("generateQuestion", () => {
  it("builds a question about the given country with distractors from the pool", () => {
    const germany = getCountryByCode("DE")!;
    const question = generateQuestion(germany, "capital", countries, "medium");

    expect(question).toEqual({
      type: "capital",
      params: { countryCode: "DE" },
      options: expect.arrayContaining(["Berlin"]),
      answer: "Berlin",
      difficulty: "medium",
    });
    expect(new Set(question.options).size).toBe(4);
    expect(question.options).not.toContain("");
  });
});
