# UI "Wow" Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every screen, card and dialog of WorldExplorer a layered, animated, engaging-but-calm look in light and dark mode, delivered as small incremental PRs.

**Architecture:** First a foundation PR (tokens, motion rules, preferences, animated backdrop, `react-native-svg`), then shared primitives (ring, counter, dialog, segmented control, skeleton), then one PR per screen group. Everything animates on the UI thread (Reanimated 3) and degrades to a static layout when motion is reduced. No new design language per screen: screens only compose the shared primitives.

**Tech Stack:** Expo 53, React Native 0.79, TypeScript, Reanimated ~3.17, lottie-react-native 7.2, expo-linear-gradient, expo-haptics, react-native-paper 5, **new:** `react-native-svg` (via `npx expo install`), Jest + RNTL, i18next.

**Spec:** `docs/superpowers/specs/2026-12-09-ui-wow-preview.html` (interactive reference, 7 phones; screen numbers below refer to it) + the "Decisions" section of this plan.

## Global Constraints

Every task's requirements include this section.

- Colors, spacing, radii, shadows only from `theme/tokens.ts`; no hex/rgb literals outside it (tests exempt). Support both themes through `useTheme()`.
- WCAG AA: 4.5:1 text contrast on every gradient/hero in **both** themes (use a scrim), touch targets ≥ 48dp, `accessibilityLabel`/`accessibilityRole` on every interactive element.
- i18n: every user-facing string via `useTranslation()`; keys added to **all five** `locales/{en,es,fr,de,pl}.json` (CLAUDE.md says `src/locales`; the real directory is `locales/`, verify). `npm run countries:validate` must pass.
- No `any`, no `console`, no floating promises. `npm run lint` uses `--max-warnings=167`: never raise it; if you fix warnings, lower it and update `docs/lint-baseline.md`.
- Existing screen tests must keep passing; update them when markup changes, never delete coverage.
- Motion budget (the "not overwhelming" rule):
  - one climax animation per screen and per event; everything else is a micro-motion;
  - durations: micro 150-250 ms, entering 300-400 ms, celebration ≤ 1200 ms; entering stagger ≤ 6 items × 60 ms;
  - loops (backdrop drift, flame, plane) pause when the screen is unfocused or the app is in the background;
  - when motion is reduced (OS Reduce Motion **or** the in-app setting) there are no loops and no climax animations, and all content stays visible and usable.
- Animations run as Reanimated worklets; no `setState` per frame.
- Flags come from `assets/flags` through `utils/flagAssets.ts` (not emoji; the preview uses emoji only for convenience).
- Facts shown to users come from `data/countries.json` / `data/historicalFacts.json`. Nothing in the preview's sample copy (e.g. "12 time zones") may be shipped unless it is in the data.
- Git: branch `feat/<name>` per task, commits `type: message` (commitlint), PR title also conventional. **No mention of AI/Claude anywhere** (commits, PR title/body, changelog, README); no trailers; merge with an empty body (`--body ""`) after `git log` shows no trailers.
- Versions are not bumped in feature PRs. Bump once in Task 12 with `npm run bump`. Prod state (project memory, 2026-12): prod 2.0.9 (153), 2.1.3 (157) in open testing, never promote 2.1.2, next versionCode 158.
- Repo layout differs from CLAUDE.md: real code lives in root `screens/`, `context/`, `utils/`, `theme/` plus `src/components/`. Verify paths before editing; new shared components go to `src/components/ui/`, tests in a sibling `__tests__/`.

## Review Focus

Input classes the spec implies but no screen task covers by itself. Each is pinned by a test in the owning task (named there).

1. Reduce Motion on (OS or in-app): no loops/climax, content identical and tappable. (Task 1, 4, 5, 8)
2. Font scale 200 % and 320 dp width: hero, chips, cards, nav labels do not clip or overlap (cf. #107). (Task 3, 4, 6, 7)
3. App/screen goes to background or loses focus: loops and 1 s countdown stop, no leaked timers after unmount. (Task 1, 4)
4. Missing or corrupt AsyncStorage value (first launch, invalid JSON, old theme value): defaults, no crash, no lost user data. (Task 1, 9)
5. Floating nav bar vs `AdBanner` and system insets: no overlap, ad not adjacent to a tap target (AdMob accidental-click policy). (Task 3)

## Decisions to confirm before the dependent task starts

| # | Question | Recommendation | Blocks |
|---|----------|----------------|--------|
| D1 | Nav bar as real bottom-tab navigator or as overlay over the existing single Stack? | Overlay: keep the Stack, render the bar from `App.tsx` using navigation state. Tabs would change back-stack behaviour and many tests. | Task 3 |
| D2 | There is no "daily goal" in the app (preview shows 2/5). What does the streak ring show? | Progress to the next streak milestone (7 / 30 / 100 / 365). Uses existing data, invents no feature. | Task 5 |
| D3 | Card gradient per country (from flag colors) or per region? | Per region from tokens first (cheap, contrast-safe); per-country later. | Task 6, 7 |
| D4 | Explore list: single column or 2-column grid? | 2-column `FlatList numColumns={2}`, uniform cards (masonry deferred). | Task 6 |
| D5 | Share-card after quiz (`react-native-view-shot` + `expo-sharing`, two new native deps)? | Separate optional PR after Task 12. | none |
| D6 | Real full-screen light/dark crossfade (preview does it in CSS)? | Not cheap in RN. Scope: animate backdrop + nav bar colors only. | Task 9 |

## File Structure

New (all under existing roots):
- `theme/tokens.ts` (modify): `motion`, `backdrop`, `hero`, `regionGradients`, `navBar` tokens.
- `context/PreferencesContext.tsx` + `__tests__`: persisted `reduceMotion`, `hapticsEnabled`.
- `hooks/useMotion.ts` (next to `useQuizDifficulty`): single source for "is motion reduced" and entering animations.
- `hooks/useCountdown.ts`, `hooks/useGreeting.ts`.
- `utils/motion/bezier.ts`: `bezierPoint`, `bezierAngle` (used by the plane).
- `utils/streak.ts`: `getWeekActivity`, `nextMilestone`.
- `src/components/ScreenBackground.tsx` (modify): animated backdrop, same public API.
- `src/components/ui/`: `ProgressRing`, `AnimatedNumber`, `ConfirmDialog`, `SegmentedControl`, `Skeleton`, `CountryCard`, `HeroDailyCountry`, `FlightPath`, `StreakCard`; `Card` gets `variant="glass"`.
- `src/components/Navigation/AppNavBar.tsx`: overlay wrapper around the existing `FloatingNavBar`.
- `screens/settings/*`: sections split out of the 922-line `SettingsScreen.tsx`.

## Dependency graph and parallelism

```
T0 docs ─ T1 foundation ─ T2 primitives ─┬─ T3 nav ─────────┐
                                         ├─ T4 home hero ─ T5 streak
                                         ├─ T6 explore ─ T7 details
                                         ├─ T8 quiz
                                         └─ T9 settings ─ T10 secondary screens ─ T11 empty/skeleton ─ T12 polish+release
```

- T1 → T2 strictly sequential. After T2, at most **two** agents in parallel in separate worktrees (`isolation: "worktree"`, then `npm ci` or `npx husky` once per worktree) and only on disjoint files: e.g. (T4, T6), (T7, T8), (T3, T9).
- Hot spots that force ordering: `HomeScreen.tsx` (T4 before T5), `App.tsx` (T3 only), `locales/*.json` (every PR; rebase before opening the PR and re-run `npm run countries:validate`), the lint number in `package.json` (set to the new total, never above `main`).

## Standard PR loop (applies to every task; not repeated below)

- [ ] **L1** Branch from fresh `main` (worktree if parallel); `npm ci`.
- [ ] **L2** Write the failing tests named in the task; run `npx jest <path>` and see them fail for the right reason.
- [ ] **L3** Implement the signatures named in the task; run the same tests green.
- [ ] **L4** Run `npm test -- --ci`, `npx tsc --noEmit`, `npm run lint`, `npm run countries:validate`.
- [ ] **L5** Dispatch `reviewer` agent (always), plus `correctness` when the task touches async/effects/AsyncStorage/timers, plus `security` when it adds a dependency or touches ads/premium/config. Fix Critical and Important findings.
- [ ] **L6** Dispatch a general-purpose test agent for gaps; then `reviewer` over the **test diff** (assertions meaningful, deterministic, negative paths).
- [ ] **L7** Commit logic and Prettier reformat of old files in **separate** commits. Check `git log` for trailers. Push; open PR with a conventional title and a plain description (what, why, how tested, screenshots light + dark).
- [ ] **L8** Merge only when CI is green and review is clean: squash with `--body ""`, delete branch.

## Agent brief (paste at the top of every agent prompt, fill the placeholders)

```
Repo: /Users/rafalciesielski/Developer/WorldExplorer (Expo 53 / RN 0.79). Task: <Task N from docs/superpowers/plans/2026-12-09-ui-wow-redesign.md>.
Read first: CLAUDE.md, the plan's "Global Constraints", your task section, preview screen <N> in docs/superpowers/specs/2026-12-09-ui-wow-preview.html, and the files listed under "Files".
Use the ux-ui-mobile skill. Follow the Standard PR loop L1-L8.
Do: exactly the task's Requirements, signatures and tests.
Do not: touch files outside the task, add dependencies not listed, change versions, hardcode colors/strings, raise the lint ceiling, or add any AI/Claude mention to commits, PRs or docs.
Report: changed files, test/lint/tsc output, light+dark screenshots or a description of what you verified, open questions.
```

---

### Task 0: Docs-only PR for this plan and the preview

**Branch:** `docs/ui-wow-plan`. Docs-only: skips code review and tests (CLAUDE.md exception).

**Files:**
- Create: `docs/superpowers/plans/2026-12-09-ui-wow-redesign.md`, `docs/superpowers/specs/2026-12-09-ui-wow-preview.html`

- [ ] Commit `docs: add ui wow redesign plan and preview`, open PR, merge. (Prettier will reformat the md on commit; that is expected.)

---

### Task 1: Foundation: tokens, motion rules, preferences, animated backdrop

**Branch:** `feat/ui-foundation`. **Preview:** all phones (the backdrop), screen 5.

**Files:**
- Modify: `theme/tokens.ts`, `src/components/ScreenBackground.tsx`, `utils/haptics.ts`, `App.tsx` (provider only), `package.json` (+`package-lock.json`: `react-native-svg`)
- Create: `context/PreferencesContext.tsx`, `hooks/useMotion.ts`
- Test: `context/__tests__/PreferencesContext.test.tsx`, `hooks/__tests__/useMotion.test.tsx`, `src/components/__tests__/ScreenBackground.test.tsx` (extend), `utils/__tests__/haptics.test.ts` (extend)

**Interfaces:**
- Produces:
  - tokens: `motion = { duration: { micro: 200, enter: 350, celebrate: 1000 }, spring: { soft: { damping: 16, stiffness: 180 }, pop: { damping: 10, stiffness: 220 } }, stagger: { step: 60, max: 6 } }`
  - `theme.backdrop: { a: string; b: string; c: string; grid: string }`, `theme.hero: { from: string; via: string; to: string; scrim: string }` for light and dark (values from the preview's `--bgA/B/C/--grid/--hero1-3/--scrim`, moved into `palette`)
  - `regionGradients: Record<"Europe"|"Asia"|"Americas"|"Africa"|"Oceania"|"Antarctic"|"default", [string, string]>` per theme, text on top always with a scrim (D3)
  - `usePreferences(): { reduceMotion: boolean; hapticsEnabled: boolean; setReduceMotion(v: boolean): Promise<void>; setHapticsEnabled(v: boolean): Promise<void>; isLoaded: boolean }` (AsyncStorage keys `pref_reduce_motion`, `pref_haptics`)
  - `useMotion(): { reduced: boolean; entering(index?: number): ReanimatedEntry | undefined }`; `reduced` is true when OS Reduce Motion (Reanimated `useReducedMotion()`) **or** `preferences.reduceMotion`; `entering(i)` returns `FadeInDown.delay(min(i, stagger.max) * stagger.step).duration(motion.duration.enter)` or `undefined` when reduced
  - `ScreenBackground` keeps its current props and adds none: draws gradient (`backdrop.a → theme.colors.background → backdrop.b`), three radial-gradient blobs (`react-native-svg` `RadialGradient`, no blur filter), a dot grid and a 520 px globe-lines layer rotating once per 120 s
  - `utils/haptics.ts`: every `trigger*Haptic` becomes a no-op when `hapticsEnabled` is false (read from a module-level flag set by `PreferencesProvider`)

- [ ] **Tests (L2)**
  - `PreferencesContext`: defaults `{reduceMotion:false, hapticsEnabled:true}` on empty storage; `"not-json"` and `"yes"` in storage fall back to defaults without throwing; `setReduceMotion(true)` persists and survives remount.
  - `useMotion`: `reduced === true` when the preference is on; `entering(10)` delay equals `6 * 60`; `entering()` is `undefined` when reduced.
  - `ScreenBackground`: renders in light and dark; with `reduced` the rotating layer has no animation style; unmount cancels animations (spy on `cancelAnimation`).
  - `haptics`: with `hapticsEnabled=false`, `Haptics.impactAsync` is not called.
- [ ] **Implement (L3)**; also pause the loops when `useIsFocused()` is false or `AppState` is not `active`.
- [ ] **Verify performance:** backdrop adds no JS-thread work per frame (only `useAnimatedStyle`); render the layer with `renderToHardwareTextureAndroid`. Check `npx expo install react-native-svg` autolinks and the jest mock works.
- [ ] **Agents:** reviewer + correctness (AsyncStorage, timers) + security (new native dependency, check version is the one Expo 53 pins).

**Requirements:** the backdrop is visibly present but low-contrast: text contrast on cards is unchanged (AA) in both themes; existing screens that already use `ScreenBackground` (Home, Explore, Map, Details, Quiz, Settings) pick it up with no edits.

---

### Task 2: Shared primitives and dialogs

**Branch:** `feat/ui-primitives`. **Preview:** screens 2, 5, 6.

**Files:**
- Create in `src/components/ui/`: `ProgressRing.tsx`, `AnimatedNumber.tsx`, `ConfirmDialog.tsx`, `SegmentedControl.tsx`, `Skeleton.tsx`
- Modify: `Card.tsx` (variant), `ToggleSwitch.tsx` (spring thumb), `EmptyStateCard.tsx` (icon + title + body + optional CTA)
- Test: sibling `__tests__/` for each

**Interfaces:**
- Produces:
  - `ProgressRing({ size: number; strokeWidth: number; progress: number /*0..1, clamped, NaN→0*/; color?: string; trackColor?: string; accessibilityLabel: string; children?: ReactNode })`, role `progressbar` with `accessibilityValue={{ min: 0, max: 100, now: round(progress*100) }}`
  - `AnimatedNumber({ value: number; format?: (n: number) => string; duration?: number })`; reduced motion renders the final formatted value immediately
  - `ConfirmDialog({ visible: boolean; title: string; message?: string; confirmLabel: string; cancelLabel: string; destructive?: boolean; onConfirm(): void; onCancel(): void })`; themed, closes on backdrop press and Android back, focus trapped, `accessibilityViewIsModal`
  - `SegmentedControl<T extends string>({ options: { key: T; label: string }[]; value: T; onChange(key: T): void; accessibilityLabel: string })`, sliding indicator, each segment ≥ 48dp
  - `Skeleton({ height: number; width?: number | string; radius?: number })`, shimmer loop only when not reduced
  - `Card` prop `variant?: "solid" | "glass"` (glass = `surface` at ~78 % alpha token, no blur dependency)

- [ ] **Tests (L2)**: `ProgressRing` clamps `1.4 → 100`, `NaN → 0`, `-1 → 0`; `AnimatedNumber` under reduced motion shows `format(value)` on first render; `ConfirmDialog` calls `onCancel` (not `onConfirm`) on backdrop press and on hardware back, destructive button uses the danger token; `SegmentedControl` fires `onChange` once per tap and not for the active key; `Skeleton` has no animated style when reduced.
- [ ] **Agents:** reviewer + correctness (animation cleanup).

**Requirements:** components are stateless presentation, no screen imports; every one has light and dark story in the tests via `ThemeProvider`.

---

### Task 3: Floating nav bar on all main screens

**Branch:** `feat/app-nav-bar`. **Preview:** nav bar on every phone. **Needs D1.**

**Files:**
- Create: `src/components/Navigation/AppNavBar.tsx`, `hooks/useNavBarInset.ts`
- Modify: `App.tsx`, `src/components/Navigation/FloatingNavBar.tsx` (sliding pill indicator, light haptic on change), `screens/quiz/QuizScreen.tsx` and `screens/SettingsScreen.tsx` (drop their local bar), `src/components/AdBanner.tsx` placement
- Test: `src/components/Navigation/__tests__/AppNavBar.test.tsx`, existing `FloatingNavBar` tests, `SafeAreaInsets.test.tsx`

**Interfaces:**
- Consumes: `FloatingNavBar` props `{ currentRoute; onNavigate; items; testID }`
- Produces: `AppNavBar()` reads the current route from `useNavigationContainerRef` + `onStateChange`; visible on `Home | Explore | Map | Quiz (selection) | Settings`, hidden on `CountryDetails | QuizResults | Comparison | Favorites | QuizStats` and during an active quiz question flow (preserve what `QuizScreen` does today; read it first). `useNavBarInset(): number` = bar height + gap + bottom safe-area inset; screens add it to list/content bottom padding.

- [ ] **Tests (L2)**: bar visible on `Explore`, hidden on `CountryDetails`; `onNavigate("Map")` calls `navigation.navigate("Map")`; selected item has `accessibilityState.selected`; `useNavBarInset()` includes a 34 px mocked bottom inset (Review Focus 2, 5).
- [ ] **Ads:** `AdBanner` sits above the bar with a spacer ≥ 16 dp; confirm no layout where an ad touches a nav target. **Agents:** reviewer + security (ads policy) + correctness (navigation state).

**Requirements:** back-stack behaviour unchanged; `Settings`/`Quiz` look the same as before except the bar now slides; no screen content hidden behind the bar at font scale 2.0.

---

### Task 4: Home hero "Country of the day" with flight animation

**Branch:** `feat/home-hero`. **Preview:** screen 1.

**Files:**
- Create: `src/components/ui/HeroDailyCountry.tsx`, `src/components/ui/FlightPath.tsx`, `utils/motion/bezier.ts`, `hooks/useCountdown.ts`, `hooks/useGreeting.ts`
- Modify: `screens/HomeScreen.tsx`, `src/components/ui/DailyChallengeCard.tsx` (keep props and behaviour; render via the hero or delete only after tests are migrated)
- Test: `utils/motion/__tests__/bezier.test.ts`, `hooks/__tests__/useCountdown.test.ts`, `useGreeting.test.ts`, `src/components/ui/__tests__/HeroDailyCountry.test.tsx`, `screens/__tests__/HomeScreen.test.tsx`

**Interfaces:**
- Consumes: `utils/dailyCountry.ts` (today's country), `FLAG_ASSETS`, `assets/animations/rotating-earth.json` (currently unused; check it looks right on both gradients, otherwise draw the SVG meridians from the preview)
- Produces:
  - `bezierPoint(t: number, p: [Pt, Pt, Pt, Pt]): Pt`; `bezierAngle(t: number, p: [Pt, Pt, Pt, Pt]): number` (radians of the tangent). Both are worklets.
  - `FlightPath({ width: number; height: number; path: [Pt, Pt, Pt, Pt]; origin: Pt })`
  - `useCountdown(target: Date): { hh: string; mm: string; ss: string; msLeft: number }` ticking every second **only while focused**
  - `useGreeting(now?: Date): "greetingNight" | "greetingMorning" | "greetingAfternoon" | "greetingEvening"` (i18n keys; 0-4, 5-11, 12-17, 18-23)
  - `HeroDailyCountry({ country: Country; onPress(): void })`

**Plane behaviour (the requested change; preview `.plane`):** the plane appears at a point on the rotating globe (a small ping ring marks the take-off point), flies along a cubic Bézier arc across the hero, **shrinks continuously** while it flies (scale 1.15 → 0.06), fades out at ~88 % of the cycle, stays hidden until the cycle ends, then restarts. It does **not** spiral or orbit. Implementation: one `progress` shared value `0 → 1` (`withRepeat(withTiming(1, { duration: 5600, easing: Easing.bezier(.35,.1,.55,1) }), -1)`); position from `bezierPoint(progress, path)`, rotation from `bezierAngle` plus a 45° offset because ✈️ faces north-east; scale via `interpolate(progress, [0, .06, .88, 1], [.25, 1.15, .06, .06])`; opacity via `interpolate(progress, [0, .06, .78, .88, 1], [0, 1, 1, 0, 0])`. Reduced motion: plane not rendered, ping ring not rendered. Use a vector/Lottie icon or the emoji only if it renders identically on the Android test devices; otherwise an SVG plane path.

- [ ] **Tests (L2)**
  - `bezier`: `bezierPoint(0, p)` equals `p[0]`, `bezierPoint(1, p)` equals `p[3]`; for the symmetric control polygon `[(0,0),(0,1),(1,1),(1,0)]` the point at `t=.5` is `(.5,.75)`; `bezierAngle(0, p)` points from `p[0]` toward `p[1]`.
  - `useCountdown`: with fake timers and target now + 61 s returns `00:01:01`, one tick later `00:01:00`; stops ticking after unmount and when unfocused (Review Focus 3); at/after target returns zeros, not negatives.
  - `useGreeting`: 04:59 → night, 05:00 → morning, 17:59 → afternoon, 18:00 → evening.
  - `HeroDailyCountry`: shows country name, capital, region (no invented facts); pressing the CTA calls `onPress`; accessible label does not include the ticking seconds; reduced motion renders no `FlightPath`.
  - `HomeScreen`: existing tests still green; hero visible; four quick-action cards navigate to Quiz, Map, Favorites, Comparison.
- [ ] **Agents:** reviewer + correctness (timers, focus, worklets).

**Requirements:** content vertically balanced (centered in the space above the nav bar, not glued to the top); only the plane and the globe move continuously, the CTA shimmer runs at most once per 3.2 s; the hero passes AA contrast in both themes.

---

### Task 5: Streak card and milestone celebration

**Branch:** `feat/streak-card`. **Preview:** screen 2. **Needs D2 and Task 4 merged.**

**Files:**
- Create: `src/components/ui/StreakCard.tsx`, `utils/streak.ts`
- Modify: `screens/HomeScreen.tsx` (replace badge at ~83-100 and ~220), `screens/QuizStatsScreen.tsx` (reuse the card header)
- Test: `utils/__tests__/streak.test.ts`, `src/components/ui/__tests__/StreakCard.test.tsx`

**Interfaces:**
- Consumes: `useQuizHistory()` (`stats.currentStreak`, `sessions`) from `context/QuizHistoryContext.tsx`; `calculateStreak` stays the single source of truth for the number.
- Produces:
  - `getWeekActivity(sessions: QuizSession[], now: Date): boolean[]` (7 entries, Monday first, local calendar days)
  - `nextMilestone(streak: number): { target: number | null; progress: number }` with milestones `[7, 30, 100, 365]`; `nextMilestone(0) → {7, 0}`, `nextMilestone(7) → {30, 0}`, `nextMilestone(365) → {null, 1}`
  - `StreakCard({ streak: number; week: boolean[]; milestone: { target: number | null; progress: number } })`

- [ ] **Tests (L2)**: `getWeekActivity` with sessions on Tuesday and Wednesday returns `[false,true,true,false,false,false,false]`; a session at 23:59 local counts for that day and one at 00:01 the next day for the next (no UTC shift); empty sessions → all false. `nextMilestone` cases above, plus `nextMilestone(6)` → `{7, 6/7}`. `StreakCard` under reduced motion has no flame loop; the celebration plays once per milestone: persisted key `streak_milestone_celebrated` (value = highest celebrated milestone); corrupt value → treated as 0 (Review Focus 4).
- [ ] **Agents:** reviewer + correctness (date logic, AsyncStorage).

**Requirements:** flame flicker only while the streak is > 0 and the screen is focused; celebration uses `assets/animations/achievement.json` (verify it fits, else skip the Lottie and use a spring + haptic) and is the single climax on Home when it plays.

---

### Task 6: Explore: search, chips, country cards

**Branch:** `feat/explore-cards`. **Preview:** screen 3. **Needs D3, D4.**

**Files:**
- Create: `src/components/ui/CountryCard.tsx`
- Modify: `screens/ExploreScreen.tsx` (extract the `renderItem` at ~110, chips at ~175), `src/components/ui/SearchBar.tsx` (clear button, focus ring), `src/components/ui/EmptyStateCard.tsx` usage
- Test: `screens/__tests__/ExploreScreen.test.tsx`, `ExploreScreenFilterChips.test.tsx`, `src/components/ui/__tests__/CountryCard.test.tsx`

**Interfaces:**
- Produces: `CountryCard({ country: Country; index: number; isFavorite: boolean; onPress(): void; onToggleFavorite(): void })`, gradient from `regionGradients[country.region]`, flag from `FLAG_ASSETS`, entering animation from `useMotion().entering(index)` only for the first screenful, heart with `motion.spring.pop` + light haptic.

- [ ] **Tests (L2)**: query `"pol"` shows Poland and hides France; diacritics-insensitive (`"cote"` finds `Côte d'Ivoire`); region chip + query combine (AND); clear button resets query and shows the full list; no match → empty state with a "clear filters" CTA; result count has `accessibilityLiveRegion="polite"`; toggling the heart calls `onToggleFavorite` and not `onPress`; a 40-character country name does not overflow the card at font scale 2.0 (Review Focus 2).
- [ ] **Agents:** reviewer + correctness (filter state, list perf: `keyExtractor`, `React.memo` on the card, `getItemLayout` if rows are fixed height).

**Requirements:** chips keep the padding fix from #107; sliding chip indicator measured with `onLayout` (no hardcoded widths); `AdBanner` placement preserved.

---

### Task 7: Country details

**Branch:** `feat/country-details-hero`. **Preview:** screen 7. **Needs Task 6 merged (shares `CountryCard` gradient helper).**

**Files:**
- Modify: `screens/CountryDetailsScreen.tsx` (header, tabs `DETAIL_TABS` stay)
- Create: `src/components/ui/FactTile.tsx`, `src/components/ui/PopulationBar.tsx`
- Test: `screens/__tests__/CountryDetailsScreen.test.tsx`

**Interfaces:**
- Produces: `FactTile({ icon: string; label: string; value: string })`; `PopulationBar({ population: number; worldPopulation: number })` with `worldPopulation` a documented constant in `utils/` (value, year and source in a comment) and label "≈ x % of world population" (i18n).

- [ ] **Tests (L2)**: missing optional fields (no currency/languages) → the tile is omitted, not "undefined"; `population=0` or missing → bar hidden; "Did you know" comes from `data/historicalFacts.json` and is hidden when there is none for the country; the actions "Quiz about this country" (from #113), "Compare", "Favorite" keep their handlers; tab switching still works (`accessibilityRole="tab"`).
- [ ] **Agents:** reviewer.

**Requirements:** the header animates once on entry (bar fill 1.2 s); no continuous loops on this screen except the flag float (pauses when unfocused).

---

### Task 8: Quiz feedback and results

**Branch:** `feat/quiz-feedback`. **Preview:** screen 4.

**Files:**
- Modify: `screens/quiz/QuizScreen.tsx`, `src/components/ui/QuestionCard.tsx`, `src/components/ui/ProgressBar.tsx` (gradient), `screens/quiz/QuizResultsScreen.tsx`, `screens/quiz/answerColors.ts` (only if contrast needs it)
- Test: `screens/quiz/__tests__/*` (create next to existing), `src/components/ui/__tests__/ProgressBar.test.tsx`

**Interfaces:**
- Consumes: `ProgressRing`, `AnimatedNumber`, `useMotion`, `utils/haptics`.
- Produces: combo = consecutive correct answers computed in `QuizScreen` state; badge shown at ≥ 2.

- [ ] **Tests (L2)**: correct answer → success style + success haptic, wrong → error style + shake + the correct option highlighted; combo resets to 0 on a wrong answer and increments on correct; combo badge hidden at 1; results `AnimatedNumber` ends at the exact percentage; confetti plays only when score ≥ 80 % **or** a new best, never otherwise; reduced motion → no shake, no confetti, final values immediate.
- [ ] **Agents:** reviewer + correctness (state across questions, timers cleared on leaving the screen).

**Requirements:** answer colors keep AA contrast (existing fix #108); the confetti is the single climax of the results screen; localized question text untouched.

---

### Task 9: Settings

**Branch:** `feat/settings-redesign`. **Preview:** screen 6. **Needs D6.**

**Files:**
- Create: `screens/settings/PremiumCard.tsx`, `AppearanceSection.tsx`, `QuizSection.tsx`, `ExperienceSection.tsx`, `AboutSection.tsx`, `DangerZone.tsx`
- Modify: `screens/SettingsScreen.tsx` (compose only), `context/ThemeContext.tsx` (`themePreference: "system" | "light" | "dark"`, `setThemePreference`), `src/components/ui/ToggleSwitch.tsx`
- Test: `screens/__tests__/SettingsScreen.test.tsx` (keep), new section tests, `context/__tests__/ThemeContext.test.tsx`

**Interfaces:**
- Consumes: `SegmentedControl`, `ConfirmDialog`, `usePreferences`, `usePremium`.
- Produces: `ThemeContext` keeps `toggleTheme` for compatibility and the storage key `app_theme_preference`; legacy stored values (`"light"`, `"dark"`) still load; unknown value → `"system"`.

- [ ] **Tests (L2)**: all `Alert.alert` call sites (reset data, restore purchases, error cases at ~109, 148, 171-197) are replaced by `ConfirmDialog`; reset data requires confirm and calls the same clearing code as before (verify nothing else is cleared); hardcoded English strings ("Error", "Success", "Failed to …") move to i18n in all five locales; haptics and reduce-motion toggles persist via `usePreferences` and take effect immediately; theme `"system"` follows the OS scheme and stops following after an explicit choice; corrupt stored theme value → `"system"`, no crash (Review Focus 4).
- [ ] **Agents:** reviewer + correctness (AsyncStorage, theme migration) + security (premium/purchases flow unchanged; no secrets logged).

**Requirements:** the 922-line file is split with no behaviour change except the above; Premium card appears only when `isPremiumEnabled` (as today); theme change animates backdrop and nav bar colors only (D6).

---

### Task 10: Secondary screens: Map, Favorites, Comparison, Quiz stats

**Branch:** `feat/secondary-screens` (split into `feat/map-polish` and `feat/lists-polish` if the diff exceeds ~600 lines).

**Files:**
- Modify: `screens/MapScreen.tsx` (replace old `Animated` with Reanimated, `customMapStyle` for dark mode on Android, `animateToRegion` fly-to on marker select, region-tinted markers), `screens/FavoritesScreen.tsx`, `screens/ComparisonScreen.tsx` (its `Alert` → `ConfirmDialog`), `screens/QuizStatsScreen.tsx`, `src/components/ui/ComparisonTable.tsx`
- Test: existing `MapScreen`, `FavoritesScreen`, `ComparisonScreen`, `QuizStatsScreen` tests

- [ ] **Tests (L2)**: map card appears/disappears on marker select/deselect; dark theme passes the dark `customMapStyle` and light passes none; favorites empty state uses `EmptyStateCard` with a CTA to Explore; comparison confirm dialog cancels without side effects; stats numbers use `AnimatedNumber` with correct final values.
- [ ] **Agents:** reviewer + correctness (map lifecycle, animation cleanup).

**Requirements:** `ScreenBackground` on every screen here; no map jank when the marker count is large (no per-marker animated components).

---

### Task 11: Empty, loading and error states + splash

**Branch:** `feat/states-and-splash`.

**Files:**
- Modify: `components/SplashScreen.tsx`, `src/components/ui/ErrorCard.tsx`, `RetryErrorBanner.tsx`, all list screens' loading branches
- Test: sibling tests

- [ ] **Tests (L2)**: every list screen renders `Skeleton` rows while loading and `EmptyStateCard` when empty; the error card retry fires its handler once; the splash finishes within the existing timeout and has a static variant when motion is reduced.
- [ ] **Agents:** reviewer.

**Requirements:** the spinner Lottie is replaced by skeletons where a layout is known; one empty-state component for the whole app.

---

### Task 12: Polish, accessibility, release

**Branch:** `chore/ui-wow-polish`.

- [ ] Device matrix, light and dark each: Android 360 dp and 320 dp phones, a tablet (check `layout.maxContentWidth`), font scale 1.3 and 2.0, OS Reduce Motion on, TalkBack on; record results in the PR.
- [ ] Performance check on a mid-range Android: Home and Explore stay smooth while the backdrop and hero animate; if not, lower blob count or rasterise layers before shipping.
- [ ] Fix findings, update `RELEASE_NOTES.md` (user-focused), `npm run bump -- minor`, `npm run version:check`, then run a `dry_run=true` release dispatch and check for missing-variable warnings (per CLAUDE.md release process).
- [ ] **Agents:** reviewer + security (final dependency diff).

---

## Self-review notes

- Coverage: every preview screen maps to a task (1→T4, 2→T5, 3→T6, 4→T8, 5→T1+T11, 6→T9, 7→T7); nav bar → T3; modals are only the native `Alert.alert` calls in Settings and Comparison → T2 `ConfirmDialog`, replaced in T9 and T10.
- Out of scope on purpose: onboarding stepper (Duolingo-style), share card (D5), per-country flag gradients (D3), full-screen theme crossfade (D6).
- Not verified here: that `rotating-earth.json` and `achievement.json` look acceptable, that `react-native-svg` works under the project's Jest setup, and the exact field names in `data/countries.json`. The owning tasks say to verify these first.
