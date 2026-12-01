# WorldExplorer Development Workflow

This document outlines the development workflow and best practices for WorldExplorer using Claude Code.

## 🔄 Development Completion Sequence

Every feature, bug fix, or significant change must follow this completion workflow **before merging to main**:

```
Implementation
     ↓
Code Review (agent)
     ↓
Fix Issues (if any)
     ↓
Test Coverage (agent)
     ↓
Verify Tests Pass
     ↓
Merge to Main
```

### 1. **Implementation**

- Complete feature/fix on feature branch (e.g., `feat/feature-name`, `fix/bug-name`)
- Commit regularly with clear messages
- Push to remote

### 2. **Code Review** (Assign Agent)

- Dispatch code-review agent to assess:
  - Spec compliance (does it match requirements?)
  - Code quality (patterns, style, types, error handling)
  - Architecture (design patterns, separation of concerns)
  - Performance (memoization, unnecessary re-renders)
  - Accessibility (WCAG AA compliance where applicable)
  - i18n (all user-facing strings localized)

**Agent Assignment** (defined in `.claude/agents/`):

```
- `reviewer`    — always; spec + checklist review, verifies every finding in code before reporting
- `correctness` — for non-trivial logic (async, effects, AsyncStorage, Firebase, streak/date logic)
- `security`    — for changes touching auth, data, networking, config or CI
All: examine all modified files, flag Critical (blocks merge), Important (should fix),
Minor (nice to have), report findings ranked by severity
```

### 3. **Fix Code Review Issues**

- Address Critical findings immediately
- Address Important findings before merge
- Document Minor findings (fix in next iteration if time permits)
- Re-run code review if significant changes made

### 4. **Test Coverage** (Assign Agent)

- Dispatch a general-purpose agent to write tests for changed areas, then run the `reviewer` agent (`.claude/agents/reviewer.md`) over the test diff to check assertions are meaningful, deterministic and cover negative paths
- Target coverage:
  - Unit tests for new functions/components
  - Integration tests for feature workflows
  - Edge case tests for bug fixes
  - Accessibility tests (if UI changed)

**Test Requirements:**

- Tests must pass locally (`npm test`)
- Tests must pass in CI workflow
- No test files in root `/docs/superpowers/` (keep repo clean)

### 5. **Verify Tests Pass**

```bash
npm test                  # Local tests
npx tsc --noEmit         # TypeScript validation
npm ci                   # Dependency resolution
```

### 6. **Merge to Main**

- Create PR with description of changes
- Merge only after code review + tests both pass
- Delete feature branch after merge

---

## 📋 Exception: Docs-Only Changes

**Skip code review + tests if:**

- Changes are docs-only (README, RELEASE_NOTES, comments)
- No code changes, no dependency changes
- Example: Typo fixes, formatting, documentation updates

---

## 🛠️ Tools & Conventions

### Import Paths

- All components: `src/components/` (no root `components/` folder)
- All screens: `src/screens/` or `screens/`
- Theme/context: `src/context/`, `src/theme/`
- Tests: `__tests__/` folder in same directory as source

### Naming Conventions

- Components: PascalCase (e.g., `Button.tsx`)
- Files: Match component name
- Tests: `ComponentName.test.tsx`
- Branches: `feat/feature-name`, `fix/bug-name`, `refactor/change-name`
- Commits: `type: short message` (feat:, fix:, refactor:, docs:, test:, chore:)

### Design System

- Use design tokens from `src/theme/tokens.ts` (no hardcoded colors/spacing)
- Follow Material Design 3 patterns (rounded corners 12-16dp, elevation, ripples)
- Support dark/light modes via `useTheme()` hook
- Ensure WCAG AA accessibility (4.5:1 contrast, 48dp touch targets, semantic labels)

### i18n

- All user-facing strings via `useTranslation()` from react-i18next
- Add translation keys to `src/locales/*.json` (en, es, fr, de, pl)
- Test with `npm run countries:validate` (i18n completeness)

---

## 🔒 Local Quality Gates

Git hooks (husky 9, installed by `npm install` via `prepare`) run automatically:

- `pre-commit`: lint-staged on staged files only (`eslint --fix` then Prettier `--write` for ts/tsx/js, Prettier for json/md/yml), then `gitleaks git --staged --redact --no-banner`.
- `commit-msg`: commitlint (`@commitlint/config-conventional`, e.g. `feat: add x`) and `.claude/hooks/no-ai-trailers.sh`.
- `pre-push`: `npx tsc --noEmit` and `npm test -- --ci` (about 40 s).

In each git worktree run `npm ci` or `npx husky` once: husky sets the shared `core.hooksPath`, so a worktree without an install can lose its hooks.

The PR title is also checked with commitlint in CI (`pr-title` job in `pr-validate.yml`).

gitleaks must be installed locally, otherwise `pre-commit` fails with an install hint:
`brew install gitleaks` (macOS) or see https://github.com/gitleaks/gitleaks#installing.

### ESLint

- `npm run lint` runs ESLint 9 (flat config, `eslint.config.mjs`); `npm run lint:fix` applies autofixes. CI runs `npm run lint` in `pr-validate.yml`.
- Severity policy: `error` only for rules with zero existing hits; every rule with existing hits is `warn`. Baseline counts per rule are in `docs/lint-baseline.md`.
- Ratchet: the `lint` script uses `--max-warnings=<total baseline>`. New warnings fail lint. The number lives only in the `lint` script of `package.json` (`lint:fix` has no limit). When you fix warnings, lower it and update the informational table in `docs/lint-baseline.md`; never raise it.
- If your PR is red because `main` moved (CI lints the merge ref of your branch and `main`): rebase onto `main`, run `npm run lint`, and set the number to the new total, never above the value currently on `main`.
- Known one-time effect: lint-staged runs Prettier (double quotes per `.prettierrc`) on staged files, and much of the old code uses single quotes, so the first commit touching an old file reformats the whole file. Keep such formatting commits separate from logic changes.
- Rules: no-explicit-any, no-floating-promises, no-empty, react-hooks/exhaustive-deps, no-console, no hex/rgb color literals outside `theme/tokens.ts` (tests exempt), missing `accessibilityLabel` on interactive elements, plus `eslint-plugin-react-native-a11y`.

Prettier config (`.prettierrc`) matches the existing code style; the repo is not reformatted wholesale, files are formatted as they are touched.

---

## 📊 Code Review Checklist

When reviewing code, verify:

- [ ] **Spec Compliance** — Does implementation match the requirements?
- [ ] **Type Safety** — No `any` types, proper TypeScript
- [ ] **Error Handling** — Handles failures gracefully, not silent errors
- [ ] **Naming** — Clear, descriptive names for functions/variables/components
- [ ] **DRY** — No duplicated logic; reuses existing functions/components
- [ ] **YAGNI** — No over-engineering or unnecessary features
- [ ] **Tests** — New code has test coverage (after test agent runs)
- [ ] **Accessibility** — Color contrast, touch targets, semantic labels
- [ ] **Performance** — No unnecessary re-renders, proper memoization
- [ ] **i18n** — All user strings localized
- [ ] **Design Tokens** — Uses tokens, not hardcoded values
- [ ] **Git Hygiene** — Clear commits, no merge conflicts, clean history

---

## 🚀 Release Process

1. Bump versions with `npm run bump` (see Version bump below)
2. Update `RELEASE_NOTES.md` with user-focused changes
3. Merge to main
4. Create GitHub release from tag
5. Deploy to Play Store (internal → beta → production)

Release builds need the ads/premium secrets (`ADMOB_BANNER_ID`, `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`, optional `EXPO_PUBLIC_FIREBASE_*`) in GitHub Actions; the list and how they reach the bundle are in `.github/WORKFLOWS.md`. `scripts/release/check-env.js` fails a real publish (`dry_run=false`) when they are missing and only warns on dry runs. Always run a `dry_run=true` dispatch and check there are no missing-variable warnings before a real publish.

### Version bump

- Bump with `npm run bump -- <patch|minor|major>` (or `--to X.Y.Z`; add `--dry-run` to preview). Never edit versions by hand.
- It updates `package.json`, `package-lock.json`, `android/app/build.gradle` (versionName, versionCode +1), `app.config.js`, the README "current version in this repo" line, and adds a stub at the top of `RELEASE_NOTES.md` (fill in "What's New").
- It does not touch git: review the diff and commit yourself. It refuses to run when the sources already disagree.
- `npm run version:check` (also in CI) enforces that all sources agree.

---

## 📝 Memory System

Development decisions and workflow guidelines are stored in:

- `.claude/projects/.../memory/MEMORY.md` (index of all memories)
- `feedback_dev_workflow_rules.md` — This workflow
- `feedback_no_ai_attribution.md` — Git commit conventions
- `workflow_improvements_reference.md` — CI/CD best practices

Check memory on each new task to maintain consistency.

---

## ❓ Questions?

Refer to:

- [GitHub Issues](https://github.com/rciesielski3/WorldExplorer/issues) for feature requests/bugs
- [Design Spec](docs/superpowers/specs/) for current features
- [Implementation Plans](docs/superpowers/plans/) for ongoing work
- This file (CLAUDE.md) for workflow questions

---

## 📚 Obsidian Vault Reference

For daily notes, project context, and knowledge base — see: `~/Developer/obsidian-vault/CLAUDE.md`
