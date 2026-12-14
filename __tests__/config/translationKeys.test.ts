import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../..");
const SOURCE_DIRS = ["components", "context", "hooks", "screens", "src", "utils"];
const LANGUAGES = ["en", "es", "fr", "de", "pl"];
// `t("key")`, `i18n.t("key")` and the `labelKey: "key"` tables that are passed to `t` later.
const KEY_PATTERNS = [/(?<![\w$])t\(\s*(["'`])([\w.-]+)\1/g, /\blabelKey:\s*(["'])([\w.-]+)\1/g];
const PLURAL_SUFFIXES = ["_one", "_other"];
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
/** Keys assembled at runtime, so no source file spells them out. */
const DYNAMIC_KEYS = [
  /^difficulty_(easy|medium|hard)$/, // t(`difficulty_${difficulty}`) in the quiz
];

const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(full);
    return /\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
  });

const readSources = (): string[] =>
  [
    path.join(ROOT, "App.tsx"),
    ...SOURCE_DIRS.flatMap((dir) => sourceFiles(path.join(ROOT, dir))),
  ].map((file) => fs.readFileSync(file, "utf8"));

const usedKeys = (): string[] => {
  const keys = new Set<string>();
  for (const source of readSources()) {
    for (const pattern of KEY_PATTERNS) {
      for (const match of source.matchAll(pattern)) keys.add(match[2]);
    }
  }
  return [...keys].sort();
};

describe("translation keys used in the app", () => {
  const keys = usedKeys();

  it("finds the keys in the sources", () => {
    expect(keys).toEqual(expect.arrayContaining(["back", "settings", "selectCountry"]));
  });

  const readLocale = (language: string) =>
    JSON.parse(fs.readFileSync(path.join(ROOT, "locales", `${language}.json`), "utf8")) as Record<
      string,
      unknown
    >;

  it.each(LANGUAGES)("all exist in %s", (language) => {
    const copy = readLocale(language);
    const missing = keys.filter(
      (key) => !(key in copy) && !PLURAL_SUFFIXES.every((suffix) => `${key}${suffix}` in copy),
    );
    expect(missing).toEqual([]);
  });

  // Any quoted mention counts, so keys kept in tables or returned by a helper
  // are found without being listed here.
  it.each(LANGUAGES)("leaves no unused key in %s", (language) => {
    const sources = readSources().join("\n");
    const unused = Object.keys(readLocale(language)).filter((key) => {
      const base = key.replace(PLURAL_SUFFIX, "");
      return (
        !DYNAMIC_KEYS.some((pattern) => pattern.test(key)) &&
        !new RegExp(`["'\`]${base}["'\`]`).test(sources)
      );
    });
    expect(unused).toEqual([]);
  });
});
