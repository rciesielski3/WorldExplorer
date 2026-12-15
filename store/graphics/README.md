# Google Play graphics (app 3.0.0)

Captured from the debug build on an Android emulator (Pixel 7a, API 35, 1080x2400, light theme,
font scale 1.0, demo-mode status bar 12:00). Country favourites in the shots: Spain, Italy, Japan.

## Files

| Path                                                                | Size                                 | Play Console slot                                                                                                                                                                                      |
| ------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `feature-graphic.png`                                               | 1024x500 PNG, no alpha               | Store listing > Graphics > Feature graphic                                                                                                                                                             |
| `<locale>/phone-01-home.jpg` ... `phone-07-compare.jpg`             | 1080x1920 JPEG (q92)                 | Phone screenshots (2-8), one set per listing language                                                                                                                                                  |
| `en/phone-08-dark.jpg`                                              | 1080x1920 JPEG                       | Phone screenshots, English only (dark theme)                                                                                                                                                           |
| `tablet-10/<locale>/tablet-01-home.jpg` ... `tablet-07-compare.jpg` | 2560x1440 JPEG (q92), landscape 16:9 | Screenshots from tablet > 10-inch tablet ("Zrzuty ekranu z tabletu 10 cali"), en pl es fr de                                                                                                           |
| `tablet-7/en/tablet-0N-*.jpg`                                       | 1920x1080 JPEG (q92), landscape 16:9 | "Zrzuty ekranu z tabletu 7 cali", English only to keep the repo small; other languages can use the `tablet-10` files (Play accepts 16:9 with sides 320-3840 px in both tablet slots) or be regenerated |
| `raw/tablet/*.png`                                                  | 2560x1600 PNG8 (256 colours)         | Not uploaded; English tablet captures, source for `compose-tablet.sh`                                                                                                                                  |
| `raw/en/*.png`                                                      | 1080x2400 PNG, native captures       | Not uploaded; source for the composer                                                                                                                                                                  |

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

## Tablet slides

Captured on the same emulator with `wm size 2560x1600` and `wm density 320` (about 800x500 dp,
landscape is the natural orientation at that size, so `user_rotation` stays 0), demo-mode status
bar, same screens and favourites as the phone set (compare: Japan vs Italy). The app keeps its
phone layout in a 720 dp centred column; the slides show it inside a landscape tablet bezel with
the same gradient, font and captions (`scripts/store/captions.sh`, shared with the phone script).
One capture set serves both tablet sizes: 7-inch slides are the same raw scaled to 1920x1080.
Details and quiz are captured with the ad strip at the bottom, explore with it above the nav bar;
`compose-tablet.sh` repaints those strips like the phone script. Home, details and favourites
show less content than on a phone because the landscape viewport is only about 500 dp high.

Compose: `scripts/store/compose-tablet.sh <raw-root> store/graphics` with
`<raw-root>/<locale>/{01-home,02-explore,03-details,05-map,06-quiz,07-favorites,08-compare}.png`
(2560x1600 captures); it writes both `tablet-7/` and `tablet-10/` for every locale found. Only
the English raws are kept in `raw/tablet/` (quantised to 256 colours to save space, so recomposing
from them differs slightly from the published JPEGs, which were made from the lossless captures).
