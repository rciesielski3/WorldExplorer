# Google Play graphics (app 3.0.0)

Captured from the debug build on an Android emulator (Pixel 7a, API 35, 1080x2400, light theme,
font scale 1.0, demo-mode status bar 12:00). Country favourites in the shots: Spain, Italy, Japan.

## Files

| Path | Size | Play Console slot |
| --- | --- | --- |
| `feature-graphic.png` | 1024x500 PNG, no alpha | Store listing > Graphics > Feature graphic |
| `<locale>/phone-01-home.jpg` ... `phone-07-compare.jpg` | 1080x1920 JPEG (q92) | Phone screenshots (2-8), one set per listing language |
| `en/phone-08-dark.jpg` | 1080x1920 JPEG | Phone screenshots, English only (dark theme) |
| `raw/en/*.png` | 1080x2400 PNG, native captures | Not uploaded; source for the composer |

Locales: `en`, `pl`, `es`, `fr`, `de`. Slots: 01 home, 02 explore, 03 country details, 04 map,
05 quiz, 06 favorites, 07 compare, 08 dark home. `raw/en/04-stats.png` (Stats tab) and
`09-settings.png` are captured but not part of the slides. The slides are JPEG to keep the repo
small (PNG would be about 1.1 MB each); Play accepts JPEG or 24-bit PNG. The 512x512 app icon
is not part of this folder (source: `assets/world.png`).

## How they were made

1. Raw captures: `adb exec-out screencap -p` (or `screencap` to `/data/local/tmp` and `adb pull`)
   with `settings put global sysui_demo_allowed 1` and `am broadcast -a com.android.systemui.demo`
   (`clock hhmm 1200`, `battery level 100`, `network wifi show`, `notifications visible false`).
   LogBox toasts were dismissed before each capture. Language was switched in Settings without
   restarting the app. Only the English raw files are kept.
2. The debug build shows an AdMob test banner. `cover_banner` in the composer repaints just that
   strip with a vertical blend of the screen's own background; no app content is altered.
3. Compose: `scripts/store/compose.sh <raw-root> store/graphics` (ImageMagick 7 only; font Inter
   Bold, SIL OFL, in `scripts/store/fonts/`). With `README_SHOTS_DIR=assets/screenshots` it also
   rewrites the four README screenshots. `<raw-root>/<locale>/` must hold
   `01-home 02-explore 03-details 05-map 06-quiz 07-favorites 08-compare` (`10-dark-home` optional).

Captions are defined in the `caption_for` function of the script.
