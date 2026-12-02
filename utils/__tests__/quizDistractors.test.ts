import { generateQuestionsByDifficulty } from "../quizDifficulty";
import { Country } from "../countries";

// Deterministic seeded RNG (mulberry32)
const seededRng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const makeCountry = (i: number, capital = `Capital${i}`): Country =>
  ({
    code: `C${i}`,
    code3: `C${i}X`,
    capital,
    population: 5_000_000 + i,
    region: "Test",
    translations: { en: { name: `Country${i}` } },
  }) as unknown as Country;

const pool = (n: number): Country[] => Array.from({ length: n }, (_, i) => makeCountry(i));

describe("quiz distractors", () => {
  it("includes the correct answer exactly once and has no duplicates", () => {
    const countries = pool(40);
    for (let seed = 1; seed <= 30; seed++) {
      generateQuestionsByDifficulty(countries, "easy", 40, seededRng(seed)).forEach((q) => {
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
      });
    }
  });

  it("keeps the option count per difficulty", () => {
    const countries = pool(40);
    expect(
      generateQuestionsByDifficulty(countries, "easy", 5, seededRng(1))[0].options,
    ).toHaveLength(5);
    expect(
      generateQuestionsByDifficulty(countries, "medium", 5, seededRng(1))[0].options,
    ).toHaveLength(4);
    expect(
      generateQuestionsByDifficulty(countries, "hard", 5, seededRng(1))[0].options,
    ).toHaveLength(3);
  });

  it("dedupes distractors by capital name when countries share a capital", () => {
    const countries = [makeCountry(100, "Dup"), makeCountry(101, "Dup"), ...pool(10)];
    for (let seed = 1; seed <= 30; seed++) {
      generateQuestionsByDifficulty(countries, "easy", countries.length, seededRng(seed)).forEach(
        (q) => {
          expect(new Set(q.options).size).toBe(q.options.length);
          expect(q.options).toHaveLength(5);
        },
      );
    }
  });

  it("draws different distractors for different seeds", () => {
    const countries = pool(40);
    const distractorSets = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const [q] = generateQuestionsByDifficulty(countries, "easy", 1, seededRng(seed));
      distractorSets.add(
        q.options
          .filter((o) => o !== q.answer)
          .sort()
          .join("|"),
      );
    }
    expect(distractorSets.size).toBeGreaterThan(5);
  });

  it("is deterministic for the same seed", () => {
    const countries = pool(40);
    const a = generateQuestionsByDifficulty(countries, "easy", 10, seededRng(7));
    const b = generateQuestionsByDifficulty(countries, "easy", 10, seededRng(7));
    expect(a).toEqual(b);
  });

  it("spreads distractors across the pool instead of reusing the first capitals", () => {
    const countries = pool(40);
    const distractorUse = new Map<string, number>();
    generateQuestionsByDifficulty(countries, "easy", 40, seededRng(3)).forEach((q) =>
      q.options
        .filter((o) => o !== q.answer)
        .forEach((o) => distractorUse.set(o, (distractorUse.get(o) ?? 0) + 1)),
    );
    // Old slice(0, n - 1) behaviour surfaced only ~5 distinct distractors.
    expect(distractorUse.size).toBeGreaterThan(30);
    expect(Math.max(...distractorUse.values())).toBeLessThan(15);
  });

  it("handles a pool smaller than the option count without duplicates", () => {
    const questions = generateQuestionsByDifficulty(pool(3), "easy", 3, seededRng(1));
    expect(questions).toHaveLength(3);
    questions.forEach((q) => {
      expect(q.options).toHaveLength(3);
      expect(new Set(q.options).size).toBe(3);
      expect(q.options).toContain(q.answer);
    });
  });

  it("handles a single-country pool", () => {
    const [q] = generateQuestionsByDifficulty(pool(1), "easy", 1, seededRng(1));
    expect(q.options).toEqual([q.answer]);
  });
});
