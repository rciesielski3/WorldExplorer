# GitHub Actions Workflows

## Overview

One release workflow builds, verifies and (optionally) publishes the Android app. Supporting workflows are listed below.

### Release (`deploy-playstore.yml`)

Build the Android App Bundle, verify its signature and deploy it to Google Play.

**Trigger:** Manual (`workflow_dispatch`)
**Inputs:**

- `track`: Play Store track (internal, alpha, beta, production)
- `release_notes`: Notes for the GitHub release (production only)
- `dry_run`: boolean, default **true**. When true the workflow builds and verifies the AAB and keeps it as an artifact, but does not upload to Play, tag or create a GitHub release. A real publish needs an explicit `-f dry_run=false` (or unchecking the box) and the `main` ref; anything other than the string `false` never publishes. A dry run on a branch uses that branch's workflow file and secrets.

The version always comes from `versionName` in `android/app/build.gradle`; there is no version input.

**Job `build`:** read version, Node from `.nvmrc`, `npm ci`, `npx tsc --noEmit`, `npm test -- --ci --maxWorkers=2`, Android build, signing verification, AAB artifact upload (14 days, every run), Play upload (only when `dry_run` is false and ref is `main`), run summary.
**Job `release`:** creates the GitHub release/tag `v<versionName>` only when `dry_run` is false, the track is `production` and the ref is `main`. It is the only job with `contents: write`.

Real publishes are serialized in the `release-publish` concurrency group and a running publish is never cancelled. GitHub keeps only the newest pending run per group, so if a second publish is queued behind a running one and a third is dispatched, the second is cancelled; dispatch publishes one at a time. Each dry run gets its own group so it cannot replace a queued deploy. Build timeout: 40 minutes.

#### Deploy guard and `build-<versionCode>` tags

The first steps of `build` (full-history checkout with tags, then `scripts/version/deploy-guard.js`) fail within seconds, before Node setup, `npm ci` or Gradle. The guard fails when:

- the version sources disagree (same check as `npm run version:check`);
- a **real** publish uses a `versionCode` <= the highest `build-<N>` tag ("versionCode X was already uploaded (tag build-N); run npm run bump before publishing");
- a **real** publish is requested from a ref other than `refs/heads/main`.

A dry run never fails on an already used `versionCode` (re-running a dry run of current code is legitimate); it prints a `WARNING:` line and the step summary still builds.

**Tag convention:** after a successful Play upload the `tag-build` job (the only other job with `contents: write`) creates and pushes the annotated tag `build-<versionCode>` at the deployed commit. It fails loudly if that tag already exists on a different commit. `v<versionName>` GitHub releases are unchanged (production only). `build-154` and `build-155` were seeded manually for uploads made before the guard existed.

`tag-build` runs with `always()` (but not when the run was cancelled), so a step failing in `build` after a successful upload (for example the summary) still leaves the `build-<versionCode>` tag. It is skipped for dry runs, non-main refs and whenever the upload step did not succeed.

**Recommended (repo owner):** protect `build-*` tags with a tag ruleset (restrict deletion and updates) so a used versionCode cannot be erased from the guard's view.

**If the guard fails:** run `npm run bump`, merge, and dispatch again. If a code was uploaded to Play without a tag, create the tag by hand at the uploaded commit: `git tag -a build-<N> <sha> -m "..." && git push origin build-<N>`.

**To use:**

```bash
# Default is a dry run; safe check from any branch (build and verify only)
gh workflow run deploy-playstore.yml --ref <branch> -f dry_run=true -f track=internal

# Internal track (real upload: explicit dry_run=false required)
gh workflow run deploy-playstore.yml --ref main -f dry_run=false -f track=internal

# Production track (real upload + GitHub release)
gh workflow run deploy-playstore.yml --ref main -f dry_run=false -f track=production -f release_notes="v1.3.0 - Released"
```

The expected signing certificate SHA1 is defined once in the workflow-level `env` (`EXPECTED_SIGNING_SHA1`).

---

### Supporting Workflows

#### **PR Validation** (`pr-validate.yml`)

Automated checks on pull requests.

**Trigger:** On pull requests to main
**Checks:**

- TypeScript type checking
- Country data validation
- Flag assets verification

---

#### **Android Build Check** (`android-build-check.yml`)

Compiles the Android release bundle on pull requests to catch Gradle, native and R8 breakage before merge. Uses no secrets and never publishes.

**Trigger:** `pull_request`, only when a PR touches `android/**`, `package.json`, `package-lock.json`, `app.config.js`, `.github/actions/setup-android/**`, `.github/actions/build-aab/**` or the workflow file itself. Docs-only or JS/TS-only PRs skip it.
**Job name (stable): `android-build`**
**Steps:** `npm ci`, `setup-android`, Gradle setup, throwaway `android/app/debug.keystore` (gitignored; the release signingConfig falls back to it), `./gradlew bundleRelease -x lint`. It does not use `build-aab` because that action requires the production keystore and Maps secrets; the bundle is signed with the throwaway key and is not uploaded. Concurrency: one run per PR, newer pushes cancel older ones. Timeout: 40 minutes.

**Branch protection caveat:** a path-filtered workflow that is skipped never reports a status, so a required check named `android-build` stays "Expected, waiting" forever on PRs that do not touch those paths and blocks merging. Recommended: do NOT make it required (the owner decides); use it as an advisory check and look at it on PRs that touch Android or dependencies.

---

#### **Update Countries** (`update-countries.yml`)

Scheduled monthly country dataset updates.

**Trigger:** 1st of month at 3 AM UTC, or manual
**Purpose:** Automated maintenance of country reference data

---

## Secrets Required

For the release workflow to work, configure these GitHub Secrets:

| Secret                           | Purpose                                           |
| -------------------------------- | ------------------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`        | Base64-encoded Android keystore (production)      |
| `ANDROID_KEYSTORE_PASSWORD`      | Keystore password                                 |
| `ANDROID_KEY_ALIAS`              | Key alias in keystore                             |
| `ANDROID_KEY_PASSWORD`           | Key password                                      |
| `PLAYSTORE_SERVICE_ACCOUNT_JSON` | Google Play service account (for deploy workflow) |
| `MAPS_API_KEY`                   | Google Maps API Key (required for map features)   |

Ads and premium purchase (build-time config baked into the JS bundle; add under Settings > Secrets and variables > Actions > New repository secret, or `gh secret set <NAME>`):

| Secret                                     | Purpose                                                              | Required for real publish |
| ------------------------------------------ | -------------------------------------------------------------------- | ------------------------- |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`   | RevenueCat public Android SDK key                                    | yes                       |
| `ADMOB_BANNER_ID`                          | Real AdMob banner ad unit id (`ca-app-pub-<digits>/<digits>`)        | yes                       |
| `EXPO_PUBLIC_FIREBASE_API_KEY`             | Firebase web config (six `EXPO_PUBLIC_FIREBASE_*` vars, listed here) | warn only                 |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`         |                                                                      | warn only                 |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID`          |                                                                      | warn only                 |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`      |                                                                      | warn only                 |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |                                                                      | warn only                 |
| `EXPO_PUBLIC_FIREBASE_APP_ID`              |                                                                      | warn only                 |

Not secrets, hardcoded in `deploy-playstore.yml`: `EXPO_PUBLIC_PREMIUM_ENABLED=true`, `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID=WorldExplorer Pro` (contains a space, must match RevenueCat exactly), `EXPO_PUBLIC_REVENUECAT_PREMIUM_PRODUCT_ID=lifetime` (Play product id). `ADMOB_INTERSTITIAL_ID` is exposed in `app.config.js` but no code uses it, so it is intentionally not injected and needs no secret.

**How the values reach the bundle:** the `build-aab` action passes them as env vars of the single Gradle step only. `babel-preset-expo` inlines `process.env.EXPO_PUBLIC_*` at bundle time, and `react-native-dotenv` (`@env`, used for `ADMOB_BANNER_ID` in `utils/adConfig.ts`) merges `process.env` with any `.env` file, so no `.env` file is written in CI. Both paths were verified by building a bundle with dummy values and grepping it (`npx expo export:embed --platform android --dev false --entry-file index.ts --bundle-output <file> --assets-dest <dir>` with the env set and no `.env`). These are public client-side identifiers by design; they end up inside the shipped app.

**Release env guard (`scripts/release/check-env.js`):** runs right after the deploy guard and prints variable names only. Real publish (`dry_run=false`): fails when the premium flag is not `true`, or the RevenueCat key, entitlement id, product id or `ADMOB_BANNER_ID` is missing, or the banner id is malformed or a Google test id (`ca-app-pub-3940256099942544/*`), or any required value has leading/trailing whitespace, or the RevenueCat Android key does not start with `goog_` (messages name the variable, never the value). Dry run: the same findings are `WARNING:` lines and never fail. Missing Firebase variables only warn. In a release build without `ADMOB_BANNER_ID`, `AdBanner` renders nothing (it never shows test ads); `__DEV__` keeps the Google test id.

---

## Reusable Actions

Custom GitHub Actions used by workflows:

- **setup-android**: Installs JDK 21 and the Android SDK
- **build-aab**: Builds AAB using Gradle bundleRelease task
- **verify-aab-signature**: Verifies the AAB is signed with the expected production certificate (SHA1 passed in by the workflow)

---

## Action pinning and Dependabot

Every external `uses:` is pinned to a full commit SHA with the tag in a trailing comment, e.g. `uses: actions/checkout@<40-char sha> # v4`. A tag can be moved or hijacked; a SHA cannot. Local composite actions (`./.github/actions/...`) are not pinned.

**Updating a pin by hand** (normally Dependabot does it):

1. Resolve the tag: `gh api repos/<owner>/<repo>/git/ref/tags/<tag>`. If `object.type` is `tag` (annotated), follow `gh api repos/<owner>/<repo>/git/tags/<sha>` until `object.type` is `commit`.
2. Verify it exists: `gh api repos/<owner>/<repo>/commits/<sha> --jq .sha`.
3. Replace the SHA and the trailing comment together, in every workflow and composite action that uses it.

**Dependabot** (`.github/dependabot.yml`) runs weekly on Monday:

- `github-actions`: one grouped PR for all actions in the workflows and the composite actions; it rewrites the SHA and the `# vX` comment.
- `npm`: minor and patch updates in one grouped PR; other majors (jest, eslint, ...) come as separate PRs. The Expo SDK 53 / React Native stack is ignored entirely (all update types) because the SDK pins exact versions: `react`, `react-dom`, `react-test-renderer`, `@types/react`, `react-native`, `@react-native/*`, `expo`, `expo-*`, `@expo/*`, `@expo-google-fonts/*`, `react-native-reanimated`, `-screens`, `-gesture-handler`, `-safe-area-context`, `-maps`, `-webview`, `lottie-react-native`, `@react-native-picker/picker` and `@react-native-async-storage/async-storage`. `react-native-purchases` and `@react-native-community/netinfo` are ignored entirely and `typescript` gets patch updates only (minor/major ignored, the SDK recommends 5.8). Upgrade them by hand with `npx expo install --fix` during an SDK migration. Remaining `react-native-*` packages get minor/patch updates only (majors ignored).
- Titles use the prefix `chore(deps)` so the `pr-title` commitlint check passes. A package with a very long name can exceed the 100 character header limit and fail `pr-title`; shorten the title manually.

---

## Troubleshooting

### Build fails with "Certificate not found"

The AAB signing verification failed. Check:

1. ANDROID_KEYSTORE_BASE64 secret is set correctly
2. Keystore file is valid and accessible
3. Production keystore SHA1 matches the one configured in Google Play Console (verify with: `keytool -list -v -keystore <path-to-keystore>`)

### Play Store upload fails

Check:

1. PLAYSTORE_SERVICE_ACCOUNT_JSON secret is configured
2. Service account has necessary permissions in Google Play Console
3. Track is valid (internal, alpha, beta, production)

### GitHub Release not created

GitHub releases are only created for real (not dry-run) production deploys from `main`. The AAB is attached to every run as an artifact for 14 days.
