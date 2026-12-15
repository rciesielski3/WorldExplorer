# ESLint baseline

Current warning count. `npm run lint` fails if the total exceeds
`--max-warnings` in the `lint` script of `package.json`, the single source of truth for the total (98, measured 2026-12-15 on the fix/ui-polish-round2 branch). Lower it as warnings are fixed; never raise it. The table below is informational.

History: 316 (introduced with ESLint, PR #72) -> 172 -> 171 -> 170 (the results screen rgba literal moved to a theme token) -> 169 (one unused variable gone with the country quiz) -> 167 (typed quiz screen props) -> 161 (UI foundation: unused catch bindings in haptics, background photo `require` removed) -> 160 (UI primitives: haptics calls in ToggleSwitch and EmptyStateCard now go through `triggerLightHaptic`) -> 158 (nav bar: inline `require` calls in a test turned into imports) -> 157 (home hero) -> 156 (country details: unused info stats removed) -> 155 (favorites reconcile call no longer a floating promise) -> 144 (quiz feedback: results screen typed and its haptics go through `utils/haptics`, unused imports gone, `ProgressBar` effect dependencies complete; the table below was re-measured and had drifted) -> 134 (settings: split into typed section components, so the `navigation: any` prop, floating promises and the unused imports are gone) -> 123 (secondary screens: map theme and insets typed, unused imports and state gone, rgba top bar colour replaced by a token; the table below was re-measured) -> 119 (states and splash: the retry banner rgba literals replaced by theme tokens) -> 115 -> 114 (the ad banner rgba literal moved to a theme token) -> 113 (the Home action tiles and their `any` icon cast are gone) -> 112 (quiz statistics reads its `navigation` prop) -> 111 (UI polish round 2) -> 108 (its cleanup: unused style, variable and test binding) -> 98 (unused styles with rgba literals removed). PRs #77, #78 (hex colors to theme tokens) and #79 (accessibility labels) fixed warnings; an earlier PR exempted `app.config.js` from the hex selector (2 hits) and lowered the limit.

| Rule | Warnings |
| --- | ---: |
| `no-restricted-syntax`: hardcoded hex color | 0 |
| `no-restricted-syntax`: hardcoded rgb/hsl color | 14 |
| `no-restricted-syntax`: interactive element missing `accessibilityLabel` | 0 |
| `@typescript-eslint/no-unused-vars` | 26 |
| `react-native-a11y/has-valid-accessibility-descriptors` | 0 |
| `@typescript-eslint/no-floating-promises` | 12 |
| `@typescript-eslint/no-explicit-any` | 5 |
| `@typescript-eslint/no-require-imports` | 27 |
| `no-console` | 11 |
| `no-case-declarations` | 2 |
| `react-hooks/exhaustive-deps` | 1 |
| `prefer-const` | 0 |
| **Total** | **98** |

Rules at `error` (zero hits): `no-empty`, `react-hooks/rules-of-hooks`, all `eslint-plugin-react-native-a11y`
rules except `has-valid-accessibility-descriptors`, and all remaining `@eslint/js` / `typescript-eslint` recommended rules.

Notes:

- Color literals and the missing-label check are `no-restricted-syntax` selectors; tests, `jest.*` setup and `scripts/` are exempt from color/console/any rules.
- `app.config.js` is exempt from the hex-color selector only: it is build-time Node config (native splash / adaptive icon background) and cannot import `theme/tokens.ts`.
- Known false positive: the missing-label selector also flags `<Pressable {...props} />` (label passed via spread props).
- `utils/flagAssets.ts` and root config files (`*.config.*`, `jest.setup.js`, `jest.mocks/`) are exempt from `no-require-imports` (static `require()` asset map, 250 hits, idiomatic in React Native).
- `eslint-plugin-react-native-a11y` 3.5.1 declares ESLint ^3-^8 peers but its rules work under ESLint 9 flat config; `package.json` has an npm `overrides` entry so `npm ci` resolves. Revisit it when upgrading ESLint (the plugin has an ESLint 8 peer and low maintenance).
