#!/usr/bin/env node
// Release env guard: runs in the release workflow right after the deploy guard.
//
//   DRY_RUN=<true|false> node scripts/release/check-env.js
//
// Checks that the build-time configuration baked into the JS bundle (ads and
// premium purchase) is present. Prints variable NAMES only, never values.
//
//   - real publish (DRY_RUN=false): any missing/invalid required variable fails (exit 1);
//     the AdMob banner id must look like ca-app-pub-<digits>/<digits> and must not be a
//     Google test id (ca-app-pub-3940256099942544/*).
//   - values must not have leading/trailing whitespace; the RevenueCat Android key must start
//     with goog_ (messages never include the value).
//   - dry run (anything else, including unset): the same findings are WARNINGs, exit 0.
//   - Firebase variables are warn-only in both modes (owner decision pending).
// Only DRY_RUN=false (trimmed, case-insensitive) means a real publish, like deploy-guard.js.
// Exit codes: 0 ok, 1 failed.
"use strict";

const REQUIRED = [
  "EXPO_PUBLIC_PREMIUM_ENABLED",
  "EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY",
  "EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID",
  "EXPO_PUBLIC_REVENUECAT_PREMIUM_PRODUCT_ID",
  "ADMOB_BANNER_ID",
];

const FIREBASE = [
  "EXPO_PUBLIC_FIREBASE_API_KEY",
  "EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "EXPO_PUBLIC_FIREBASE_PROJECT_ID",
  "EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "EXPO_PUBLIC_FIREBASE_APP_ID",
];

const BANNER_RE = /^ca-app-pub-\d+\/\d+$/;
const GOOGLE_TEST_PUBLISHER = "ca-app-pub-3940256099942544/";

const present = (env, name) => typeof env[name] === "string" && env[name].trim() !== "";

/**
 * Pure decision function. Messages contain variable names only, never values.
 * @param {Record<string, string|undefined>} env
 * @param {{dryRun: boolean}} opts
 * @returns {{failures: string[], warnings: string[]}}
 */
function evaluate(env, { dryRun }) {
  const problems = [];
  for (const name of REQUIRED) {
    if (!present(env, name)) problems.push(`${name} is missing or empty`);
    else if (env[name] !== env[name].trim()) {
      problems.push(`${name} has leading or trailing whitespace`);
    }
  }
  if (
    present(env, "EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY") &&
    !env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY.trim().startsWith("goog_")
  ) {
    problems.push(
      "EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY must start with 'goog_' (Android SDK key)",
    );
  }
  if (
    present(env, "EXPO_PUBLIC_PREMIUM_ENABLED") &&
    env.EXPO_PUBLIC_PREMIUM_ENABLED.trim() !== "true"
  ) {
    problems.push("EXPO_PUBLIC_PREMIUM_ENABLED must be exactly 'true'");
  }
  if (present(env, "ADMOB_BANNER_ID")) {
    const id = env.ADMOB_BANNER_ID.trim();
    if (id.startsWith(GOOGLE_TEST_PUBLISHER)) {
      problems.push("ADMOB_BANNER_ID is a Google test id; use the real banner ad unit id");
    } else if (!BANNER_RE.test(id)) {
      problems.push(
        "ADMOB_BANNER_ID has an invalid format (expected ca-app-pub-<digits>/<digits>)",
      );
    }
  }
  const failures = dryRun ? [] : problems;
  const warnings = dryRun ? [...problems] : [];
  for (const name of FIREBASE) {
    if (!present(env, name)) warnings.push(`${name} is missing or empty (Firebase, not blocking)`);
  }
  return { failures, warnings };
}

function run(env) {
  const dryRun =
    String(env.DRY_RUN ?? "")
      .trim()
      .toLowerCase() !== "false";
  const { failures, warnings } = evaluate(env, { dryRun });
  const lines = [...warnings.map((w) => `WARNING: ${w}`), ...failures.map((f) => `FAIL: ${f}`)];
  if (failures.length === 0) {
    const note = warnings.length ? `, ${warnings.length} warning(s)` : "";
    lines.push(`Release env check passed (${dryRun ? "dry run" : "real publish"}${note})`);
    return { code: 0, lines };
  }
  return { code: 1, lines };
}

if (require.main === module) {
  const { code, lines } = run(process.env);
  for (const l of lines) (code === 0 || l.startsWith("WARNING") ? console.log : console.error)(l);
  process.exit(code);
}

module.exports = { evaluate, run, REQUIRED, FIREBASE };
