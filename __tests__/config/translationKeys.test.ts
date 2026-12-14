import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../..");
const SOURCE_DIRS = ["components", "context", "hooks", "screens", "src", "utils"];
const LANGUAGES = ["en", "es", "fr", "de", "pl"];
// `t("key")`, `i18n.t("key")` and the `labelKey: "key"` tables that are passed to `t` later.
const KEY_PATTERNS = [/(?<![\w$])t\(\s*(["'`])([\w.-]+)\1/g, /\blabelKey:\s*(["'])([\w.-]+)\1/g];
const PLURAL_SUFFIXES = ["_one", "_other"];

const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(full);
    return /\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
  });

const usedKeys = (): string[] => {
  const files = [
    path.join(ROOT, "App.tsx"),
    ...SOURCE_DIRS.flatMap((dir) => sourceFiles(path.join(ROOT, dir))),
  ];
  const keys = new Set<string>();
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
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

  it.each(LANGUAGES)("all exist in %s", (language) => {
    const copy = JSON.parse(
      fs.readFileSync(path.join(ROOT, "locales", `${language}.json`), "utf8"),
    ) as Record<string, unknown>;
    const missing = keys.filter(
      (key) => !(key in copy) && !PLURAL_SUFFIXES.every((suffix) => `${key}${suffix}` in copy),
    );
    expect(missing).toEqual([]);
  });
});
