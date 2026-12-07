import { createHash } from "crypto";
import { readFileSync } from "fs";
import path from "path";
import { countries, getCountryByCode, type Country } from "../countries";
import {
  generateCountryQuestions,
  generateQuestion,
  SAME_FLAG_GROUPS,
  type GeneratedQuestionType,
} from "../quizDifficulty";

/** Deterministic random source so a failure can be reproduced. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const questionsFor = (code: string, seed = 1) =>
  generateCountryQuestions(code, countries, seeded(seed));

const questionOf = (code: string, type: string, seed = 1) =>
  questionsFor(code, seed).find((question) => question.type === type)!;

const SEEDS = [1, 7, 42, 1234, 99999];

describe("generateCountryQuestions", () => {
  it("asks capital, flag, currency, language and region about the given country", () => {
    const questions = questionsFor("CH");

    expect(questions.map((question) => question.type)).toEqual([
      "capital",
      "countryFlag",
      "currency",
      "language",
      "region",
    ]);
    expect(questions.map((question) => question.answer)).toEqual([
      "Bern",
      "CH",
      "CHF",
      "German",
      "Europe",
    ]);
    questions.forEach((question) => {
      expect(question.params).toEqual({ countryCode: "CH" });
      expect(question.difficulty).toBe("medium");
      expect(question.options).toHaveLength(4);
    });
  });

  it("is deterministic for the same random source", () => {
    expect(questionsFor("PL", 5)).toEqual(questionsFor("PL", 5));
  });

  it.each(["AQ", "BV", "HM", "MO", "UM"])("skips the capital question for %s", (code) => {
    expect(questionsFor(code).map((question) => question.type)).not.toContain("capital");
  });

  it("asks only what the dataset knows about Antarctica", () => {
    expect(questionsFor("AQ").map((question) => question.type)).toEqual([
      "countryFlag",
      "language",
      "region",
    ]);
  });

  it("returns no questions for an unknown country", () => {
    expect(questionsFor("XX")).toEqual([]);
  });

  it.each([
    ["PS", "currency", "EGP", ["ILS", "JOD"]],
    ["PA", "currency", "PAB", ["USD"]],
    ["IN", "language", "Hindi", ["English"]],
    ["CH", "language", "German", ["French", "Italian", "Romansh"]],
  ])(
    "picks the first %s %s and never offers the other ones as wrong",
    (code, type, answer, others) => {
      for (let seed = 1; seed <= 200; seed += 1) {
        const question = questionOf(code, type, seed);
        expect(question.answer).toBe(answer);
        others.forEach((other) => expect(question.options).not.toContain(other));
      }
    },
  );

  it.each([
    ["MY", "Malaysian", ["Malay"]],
    ["BN", "Malay", ["Malaysian"]],
    ["SJ", "Norwegian", ["Norwegian Bokmål", "Norwegian Nynorsk"]],
    ["NZ", "English", ["Cook Islands Māori"]],
    ["IN", "Hindi", ["Fiji Hindi"]],
  ])("does not offer another name of a language of %s", (code, answer, aliases) => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const question = questionOf(code, "language", seed);
      expect(question.answer).toBe(answer);
      aliases.forEach((alias) => expect(question.options).not.toContain(alias));
    }
  });

  it("shows currency codes without the dataset's footnote marks", () => {
    for (const country of countries) {
      const question = questionOf(country.code, "currency");
      question?.options.forEach((option) => expect(option).not.toMatch(/\[/));
    }
  });

  it.each(["AQ", "BV", "HM", "CH"])("never offers a polar region as wrong for %s", (code) => {
    const polar = ["Polar", "Antarctic", "Antarctic Ocean"];
    for (let seed = 1; seed <= 50; seed += 1) {
      const question = questionOf(code, "region", seed);
      const wrong = question.options.filter((option) => option !== question.answer);
      polar.forEach((region) => expect(wrong).not.toContain(region));
    }
  });

  it.each(["UM", "CU", "ZW"])(
    "skips the currency question for %s, where the dataset is unreliable",
    (code) => {
      const types = questionsFor(code).map((question) => question.type);

      expect(types).not.toContain("currency");
      expect(types).toContain("language");
    },
  );

  /** Wrong options when only the listed countries can supply them. */
  const wrongFrom = (code: string, type: GeneratedQuestionType, others: string[]) => {
    const pool = [code, ...others].map((other) => getCountryByCode(other)!);
    const { options, answer } = generateQuestion(pool[0], type, pool, "medium", seeded(1));
    return options.filter((option) => option !== answer).sort();
  };

  it.each([
    ["SH", "GB"],
    ["FK", "GB"],
    ["GI", "GB"],
    ["SZ", "ZA"],
  ])("does not offer %s the currency of %s, which it also uses", (code, other) => {
    expect(wrongFrom(code, "currency", [other, "PL"])).toEqual(["PLN"]);
  });

  it("still offers pounds elsewhere", () => {
    expect(wrongFrom("PL", "currency", ["GB"])).toEqual(["GBP"]);
  });

  it.each([
    ["AF", ["IR", "TJ"]],
    ["IR", ["TJ"]],
    ["TJ", ["IR"]],
  ])("does not offer %s another name of Persian", (code, others) => {
    const wrong = wrongFrom(code, "language", [...others, "PL"]);

    expect(wrong).not.toContain("Persian (Farsi)");
    expect(wrong).not.toContain("Tajik");
    expect(wrong).toContain("Polish");
  });

  it("offers only one name of Persian at a time", () => {
    const wrong = wrongFrom("PL", "language", ["IR", "TJ"]);
    const persian = wrong.filter((option) => ["Persian (Farsi)", "Tajik"].includes(option));

    expect(persian).toHaveLength(1);
  });

  it.each([
    ["KN", "GP"],
    ["GP", "KN"],
    ["GY", "KY"],
    ["KY", "GY"],
  ])("does not offer %s the near-identical capital of %s", (code, other) => {
    expect(wrongFrom(code, "capital", [other, "PL"])).toEqual(["Warsaw"]);
  });

  it("does not offer two near-identical capitals together", () => {
    expect(wrongFrom("PL", "capital", ["KN", "GP"])).toHaveLength(1);
  });

  it("lists every group of identical flag images", () => {
    const byHash = new Map<string, string[]>();
    for (const country of countries) {
      const file = path.resolve(__dirname, "../../assets/flags", country.flagPath);
      const hash = createHash("md5").update(readFileSync(file)).digest("hex");
      byHash.set(hash, [...(byHash.get(hash) ?? []), country.code]);
    }

    for (const codes of byHash.values()) {
      if (codes.length > 1) {
        expect(SAME_FLAG_GROUPS.some((group) => codes.every((code) => group.includes(code)))).toBe(
          true,
        );
      }
    }
  });

  it.each(["NO", "FR", "US", "AU", "ID", "RO"])(
    "never offers a flag that looks like the one of %s",
    (code) => {
      const group = SAME_FLAG_GROUPS.find((codes) => codes.includes(code))!;
      for (let seed = 1; seed <= 500; seed += 1) {
        const { options } = questionOf(code, "countryFlag", seed);
        expect(options.filter((option) => group.includes(option))).toEqual([code]);
      }
    },
  );

  it("never shows two look-alike flags in one question", () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const { options } = questionOf("PL", "countryFlag", seed);
      SAME_FLAG_GROUPS.forEach((group) => {
        expect(options.filter((option) => group.includes(option)).length).toBeLessThan(2);
      });
    }
  });

  it("builds clean questions for every country in the dataset", () => {
    const ownValues = (country: Country): Record<string, string[]> => ({
      capital: [country.capital],
      countryFlag: [country.code],
      currency: country.currencies.map((currency) => currency.replace(/\[.*\]$/, "")),
      language: country.languages,
      region: [country.region],
    });

    for (const country of countries) {
      for (const seed of SEEDS) {
        const questions = questionsFor(country.code, seed);

        expect(questions.length).toBeGreaterThanOrEqual(3);
        expect(questions.length).toBeLessThanOrEqual(5);

        for (const question of questions) {
          const { options, answer, type } = question;
          expect(options).toHaveLength(4);
          expect(new Set(options).size).toBe(options.length);
          options.forEach((option) => expect(option.trim()).not.toBe(""));
          expect(options.filter((option) => ownValues(country)[type].includes(option))).toEqual([
            answer,
          ]);
          if (type === "countryFlag") {
            options.forEach((option) => expect(getCountryByCode(option)).toBeDefined());
          }
        }
      }
    }
  });
});
