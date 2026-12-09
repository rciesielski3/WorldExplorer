import en from "../../../locales/en.json";
import es from "../../../locales/es.json";
import fr from "../../../locales/fr.json";
import de from "../../../locales/de.json";
import pl from "../../../locales/pl.json";

const NEW_KEYS = [
  "cancel",
  "resetConfirm",
  "ok",
  "close",
  "error",
  "success",
  "resetDataSuccess",
  "resetDataFailed",
  "notificationSettingsFailed",
  "themeLabel",
  "themeSystem",
  "themeLight",
  "themeDark",
  "experience",
  "reduceMotion",
];
// Words that are legitimately identical to English in a given language.
const SAME_AS_EN: Record<string, string[]> = {
  es: ["error"],
  fr: ["ok"],
  de: ["ok", "themeSystem"],
  pl: ["ok"],
};
const LOCALES: [string, Record<string, string>][] = [
  ["es", es],
  ["fr", fr],
  ["de", de],
  ["pl", pl],
];

describe("settings redesign locale keys", () => {
  it.each([["en", en] as [string, Record<string, string>], ...LOCALES])(
    "%s has every new key as a non-empty string",
    (_name, locale) => {
      for (const key of NEW_KEYS) {
        expect(typeof locale[key]).toBe("string");
        expect(locale[key].trim()).not.toBe("");
      }
    },
  );

  it.each(LOCALES)("%s translates the new keys instead of copying English", (name, locale) => {
    const copied = NEW_KEYS.filter(
      (key) =>
        locale[key] === (en as Record<string, string>)[key] && !SAME_AS_EN[name].includes(key),
    );
    expect(copied).toEqual([]);
  });
});
