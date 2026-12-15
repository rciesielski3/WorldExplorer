#!/usr/bin/env node
// Fails when a Google Play listing text is missing or longer than its limit.
// Lengths are counted in characters (code points), trailing newline excluded.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LIMITS = {
  "title.txt": 30,
  "short_description.txt": 80,
  "full_description.txt": 4000,
  "release_notes.txt": 500,
};
const LOCALES = ["en-US", "pl-PL", "es-ES", "fr-FR", "de-DE"];
const root = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "store",
  "listing",
);

let failed = false;
for (const locale of LOCALES) {
  for (const [file, limit] of Object.entries(LIMITS)) {
    const p = path.join(root, locale, file);
    if (!fs.existsSync(p)) {
      console.error(`MISSING ${locale}/${file}`);
      failed = true;
      continue;
    }
    const length = [...fs.readFileSync(p, "utf8").replace(/\r?\n$/, "")].length;
    const ok = length > 0 && length <= limit;
    if (!ok) failed = true;
    console.log(`${ok ? "ok  " : "FAIL"} ${locale}/${file}: ${length}/${limit}`);
  }
}
process.exit(failed ? 1 : 0);
