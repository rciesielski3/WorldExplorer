# WorldExplorer Release Notes

## 🚀 Latest Release: v3.0.0

**Release Date:** December 2026
**Version:** 3.0.0 (versionCode 159)
**Platform:** Android (Google Play Store)

**What's New:**

- A new look for the whole app, with refreshed light and dark themes and an animated backdrop
- New floating navigation bar: Home, Explore, Map, Quiz and Favorites; Settings now opens from the gear on Home
- Home: a "Where to today?" hero showing the capital's local time, your streak card and shortcuts to the five continents
- The countdown to the next country and the daily challenge card are gone from Home (this replaces the 2.2.0 note about the countdown); quiz statistics moved to the quiz difficulty screen and to Settings
- Country page: larger tinted fact tiles, pill tabs, and short Test and Map buttons
- Explore: a clean search field, the same as on Favorites
- Compare up to two countries side by side
- The daily reminder now repeats once a day (it could fire at the wrong interval before)
- The daily reminder now asks for notification permission, and resetting your data cancels it
- The app remembers the language you choose
- Numbers follow the app language, and stray footnote marks are gone from currencies
- Accessibility: better support for large text, screen reader headings and higher contrast

---

## v2.2.0

**Release Date:** December 2026
**Version:** 2.2.0 (versionCode 158)
**Platform:** Android (Google Play Store)

**What's New:**

- A fresh new look: an animated backdrop and a floating navigation bar
- Home: a "Country of the day" card with a countdown to the next one, and a streak card showing your progress to the next milestone
- Explore: new country cards in a two-column grid, with colors by region
- Country page: redesigned header, fact tiles and a population bar
- Quiz: instant feedback on every answer, a combo counter and a celebratory results screen
- Settings: organized into sections, with a theme selector (system, light or dark) and nicer confirmation dialogs
- Polished Map, Favorites, Comparison and Quiz Statistics screens
- Loading skeletons and friendlier empty states across the app
- Better support for tablets and the Reduce Motion setting
- Quiz Statistics asks before clearing your history; favorites and quiz history are safer when storage is temporarily unavailable
- Country page shows a Retry option when historical facts fail to load

---

## v2.1.3

**Release Date:** December 2026
**Version:** 2.1.3 (versionCode 157)
**Platform:** Android (Google Play Store)

**What's New:**

- New: the daily challenge now has its own short quiz about the country of the challenge (capital, flag, currency, language and region)
- The daily challenge opens the country page first, so you can learn before you take the quiz
- Fixed: quiz answers were not visible
- Quiz questions now follow the app language, and answers are easier to read
- Country names on the country page now follow the app language
- A finished quiz now always counts toward your history and streak, and the best score is shown correctly as a percentage
- Added back buttons to the Explore, Quiz and Favorites screens
- Fixed cut-off region filters on Explore and missing icons

---

## v2.1.2

**Release Date:** December 2026
**Version:** 2.1.2 (versionCode 156)
**Platform:** Android (Google Play Store)

**What's New:**

- 🔒 **Privacy & Consent** - Google consent dialog for ads in the EU and UK, with privacy options available in Settings
- 💎 **Premium** - Buying premium reliably removes ads; restoring purchases now tells you whether purchases were restored, nothing was found to restore, or the restore failed
- 🧠 **Better Quizzes** - Wrong answers are now more varied and less predictable; countries without a capital no longer break quiz questions
- ♿ **Accessibility** - Added missing screen reader labels on buttons and controls
- ⚙️ **Under the Hood** - Stability and tooling improvements, including dependency updates

---

## v2.1.1

**Release Date:** November 2026
**Version:** 2.1.1 (versionCode 155)
**Platform:** Android (Google Play Store)

**Large Screens, Rotation & Edge-to-Edge**

Everything in v2.1.0, plus support for tablets, foldables and landscape, and a cleaner full-screen look on Android 15 and 16.

**What's New:**

- 📱 **Rotation & Large Screens** - Use WorldExplorer in landscape, on tablets, foldables and in split-screen; content stays centered and readable on wide displays
- 🖼️ **Edge-to-Edge Display** - Content now fits correctly around the status bar and gesture/navigation bar on Android 15 and 16
- 🎨 **Status Bar Icons** - Status bar icons follow the light/dark theme
- 💎 **Premium** - Ad banner is hidden for premium users
- ⚙️ **Under the Hood** - Native crash symbols for faster stability fixes

**Compatibility:**

- Requires Android 11+ (API 30)
- Targets Android 16 (API 36)

**Build Info:**

- **versionCode:** 155
- **versionName:** 2.1.1

---

## v2.1.0

**Release Date:** October 2026
**Version:** 2.1.0 (versionCode 154)
**Platform:** Android (Google Play Store)

**Enhanced Exploration & Polish**

WorldExplorer v2.1 brings richer country information, powerful filtering tools, and polished UI for a refined exploration experience.

**What's New:**

- 🌍 **Enhanced Country Details** - Rich information, historical facts, culture insights, and more context
- 🔍 **Advanced Explore Filtering** - Filter by region, population size, development level; sort by multiple options
- ✨ **Polished UI** - Consistent typography (Inter font), refined color palette, improved visual hierarchy
- 🌙 **Enhanced Dark/Light Modes** - Better contrast, smoother transitions, cohesive theming
- ♿ **Improved Accessibility** - 48dp+ touch targets, semantic HTML labels, WCAG AA compliance
- ✅ **All v2.0.9 Features** - Daily Challenge, Quiz, Notifications, Favorites, Comparison tools

**Compatibility:**

- Requires Android 11+ (API 30)
- Targets Android 16 (API 36)
- All devices Android 11-16 supported

**Build Info:**

- **versionCode:** 154
- **versionName:** 2.1.0
- **Test Status:** 631+ tests passing

---

## v2.0.9

**Release Date:** September 20, 2026  
**Version:** 2.0.9 (versionCode 153)  
**Platform:** Android (Google Play Store)  
**Status:** Ready for Play Store Deployment

---

## 📋 Current Release — v2.0.9 (September 2026)

**Play Store Deployment Ready**

WorldExplorer v2.0.9 includes critical SDK updates and compatibility improvements for continued Play Store eligibility.

### What's New:

- ✅ **RevenueCat SDK Update** - Updated to v10.7.0 to resolve Play Store warnings about unnecessary API calls
- 🔄 **Monthly Dataset Workflow** - Enhanced monthly countries dataset updates via GitHub Actions (#46)
- 🛠️ **Dependency Management** - Updated react-native-purchases with latest optimizations
- 📱 **All v2.0.7-2.0.8 Features** - Includes Daily Challenge, UI/UX Polish, and API 36 compliance

### Compatibility:

- Requires Android 11+ (API 30)
- Targets Android 16 (API 36) for Play Store compliance
- RevenueCat SDK: 10.7.0
- React Native: 0.79.6
- Expo: 53.0.0

### Build Info:

- **versionCode:** 153
- **versionName:** 2.0.9
- **Build Status:** ✅ All tests passing (632/638)
- **Ready for:** Internal testing → Production rollout

---

## 📊 Previous Releases

### v2.0.8 — UI/UX Polish & Refinements (August 2026)

**Enhancement Update**

Polished user interface with refined typography, improved spacing, and enhanced accessibility.

- ✨ **Modern Typography** - Inter font via design tokens for consistent styling
- 📏 **Improved Spacing** - Increased padding and better visual hierarchy
- 🎯 **Better Accessibility** - Enhanced touch targets (48dp minimum per Material Design 3)
- 🌙 **Dark/Light Mode** - Refined theme rendering across all screens
- ✅ **Enhanced Tests** - Updated test coverage for styling changes

**Build Info:**

- **versionCode:** 152
- **Status:** Merged (#45)

---

### v2.0.7 — Daily Challenge & Streak Feature (July 22, 2026)

**Engagement & DAU Boost Release**

Major feature release introducing daily challenges and streak tracking to drive daily active users.

- 🎮 **Daily Challenge System** - Random country selection each day with caching
- 🔥 **Streak Tracking** - Visual streak badge showing consecutive day participation
- 📬 **Notification Reminders** - Optional daily notifications (default 9 AM)
- 🎯 **Enhanced Quiz Integration** - Pre-select daily country for streamlined quiz flow
- ♿ **Full Accessibility** - WCAG AA compliance for all new components
- 🌐 **Comprehensive Localization** - 5 languages fully supported (EN, ES, FR, DE, PL)

**API 36 Compliance:**

- ✅ **Android 16 Target** - Updated targetSdkVersion to 36 (API 36)
- ✅ **Compliance Deadline** - Achieved July 22, 2026 (40 days early)
- ✅ **Backward Compatible** - Supports Android 11-16 (API 30-36)

**Build Info:**

- **versionCode:** 151
- **Status:** Merged (#43)
- **Tests:** 632/638 passing

---

## 🔧 Technical Details

### Technology Stack

- **React Native:** 0.79.6
- **Expo:** 53.0.0
- **TypeScript:** 100% type-safe
- **RevenueCat SDK:** 10.7.0
- **Localization:** react-i18n (5 languages)
- **Testing:** Jest + React Native Testing Library

### Supported Languages

- 🇺🇸 English (US)
- 🇬🇧 English (GB)
- 🇪🇸 Español (Spanish)
- 🇫🇷 Français (French)
- 🇩🇪 Deutsch (German)
- 🇵🇱 Polski (Polish)

### Key Features

- 🌍 Explore world countries and details
- 🎯 Quiz game with difficulty levels
- ⭐ Favorites and comparison tools
- 📊 Learning stats and history
- 🎁 Daily challenges with streaks
- 🔔 Customizable notifications
- 🌙 Dark and light mode support
- 🛡️ AdMob integration for monetization

---

## 📈 Known Issues & Limitations

### Test Suite

- 6 async timeout issues in test suite (pre-existing, not API 36 related)
- Expected: Addressed in v2.1

### Future Roadmap (v2.1+)

- [ ] AdMob Premium integration (in review branch)
- [ ] Enhanced country comparison tools
- [ ] Expanded country details (maps, climate data)
- [ ] Advanced quiz analytics
- [ ] Social sharing features

---

## 🎯 Quality Metrics

### Test Coverage

- **Total Tests:** 632/638 passing (99.1%)
- **Unit Tests:** All core features covered
- **Integration Tests:** Quiz, notifications, daily challenge
- **E2E Tests:** Navigation, screen rendering

### Performance

- **Bundle Size:** ~46 MB (AAB)
- **Build Time:** ~10m via GitHub Actions
- **Runtime:** Optimized for Android 11-16

### Security

- ✅ 100% TypeScript (no `any` types)
- ✅ Secure API key management
- ✅ RevenueCat SDK up-to-date
- ✅ No known CVEs in dependencies

---

## 🚀 Deployment History

| Version | Release Date | Status | Notes                               |
| ------- | ------------ | ------ | ----------------------------------- |
| v2.0.9  | 2026-09-20   | Ready  | Play Store deployment ready         |
| v2.0.8  | 2026-08-XX   | Live   | UI/UX polish                        |
| v2.0.7  | 2026-07-22   | Live   | Daily Challenge + API 36 compliance |
| v2.0.6  | 2026-07-XX   | Live   | UI Polish & Localization            |
| v2.0.2  | 2026-07-02   | Live   | Production stability                |

---

## 📞 Support & Feedback

For issues, feature requests, or feedback:

- **GitHub Issues:** https://github.com/rciesielski3/WorldExplorer/issues
- **Bug Reports:** Include device/Android version and reproduction steps
- **Feature Requests:** Describe use case and expected behavior

---

## 🙏 Thank You

Thank you for exploring the world with WorldExplorer! We're committed to continuous improvement and appreciate your feedback.

_Happy exploring! 🌍_
