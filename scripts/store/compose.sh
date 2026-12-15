#!/usr/bin/env bash
# Builds the Google Play phone screenshots (1080x1920) and the feature graphic (1024x500)
# from raw emulator captures. Needs ImageMagick 7 (`magick`) only.
#
# usage: scripts/store/compose.sh <raw-root> [out-root]
#   <raw-root>/<locale>/{01-home,02-explore,03-details,05-map,06-quiz,07-favorites,08-compare}.png
#   (10-dark-home.png is optional and used for the dark slide of the locales that have it)
#   out-root defaults to store/graphics
#
# Raw captures are 1080x2400 `adb exec-out screencap -p` PNGs with the demo status bar. The debug
# build shows an AdMob test banner above the nav bar (explore) or at the bottom (details, quiz);
# cover_banner repaints only that strip with the screen's own background gradient.
set -euo pipefail

RAW_ROOT=${1:?usage: compose.sh <raw-root> [out-root]}
OUT_ROOT=${2:-store/graphics}
HERE=$(cd "$(dirname "$0")" && pwd)
FONT="$HERE/fonts/Inter-Bold.ttf"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

W=1080
H=1920
SHOT_W=650 # screenshot width inside the slide, height = 650 * 2400 / 1080 = 1444
BEZEL=12
RADIUS=56

# cover_banner <in> <out> <patch-top> <patch-bottom> <ref-top> <ref-bottom>
# Fills rows [patch-top, patch-bottom) with a vertical blend between two clean background rows.
cover_banner() {
  local in=$1 out=$2 y0=$3 y1=$4 rt=$5 rb=$6
  local h=$((y1 - y0))
  magick "$in" \
    \( -clone 0 -crop "${W}x3+0+${rt}" +repage -scale "${W}x1!" -blur 0x6 \) \
    \( -clone 0 -crop "${W}x3+0+${rb}" +repage -scale "${W}x1!" -blur 0x6 \) \
    -delete 0 -append +repage -filter triangle -resize "${W}x${h}!" "$WORK/patch.png"
  magick "$in" "$WORK/patch.png" -geometry "+0+${y0}" -composite "$out"
}

# prepare_raw <name> <in> <out>: returns the screenshot with the ad strip covered where one exists
prepare_raw() {
  local name=$1 in=$2 out=$3
  case "$name" in
    02-explore) cover_banner "$in" "$out" 1886 2124 1882 2128 ;;
    03-details | 04-stats | 06-quiz) cover_banner "$in" "$out" 2142 2342 2138 2346 ;;
    *) cp "$in" "$out" ;;
  esac
}

# phone <png-1080x2400> <out> <width>: rounded screenshot in a dark bezel with a soft shadow
phone() {
  local in=$1 out=$2 w=$3
  local h=$((w * 2400 / 1080))
  local r=$((RADIUS * w / SHOT_W))
  local bz=$((BEZEL * w / SHOT_W))
  [ "$bz" -lt 4 ] && bz=4
  local fw=$((w + 2 * bz)) fh=$((h + 2 * bz))
  magick "$in" -resize "${w}x${h}!" \
    \( +clone -alpha extract -fill black -colorize 100 -fill white \
    -draw "roundrectangle 0,0 $((w - 1)),$((h - 1)) $r,$r" \) \
    -alpha off -compose CopyOpacity -composite "$WORK/shot.png"
  magick -size "${fw}x${fh}" xc:none -fill '#0b1020' \
    -draw "roundrectangle 0,0 $((fw - 1)),$((fh - 1)) $((r + bz)),$((r + bz))" \
    "$WORK/shot.png" -geometry "+${bz}+${bz}" -compose Over -composite "$WORK/framed.png"
  magick "$WORK/framed.png" \( +clone -background '#000a1e' -shadow 55x24+0+16 \) +swap \
    -background none -layers merge +repage "$out"
}

gradient() { # <size> <out>
  magick -size "$1" -define gradient:angle=160 gradient:'#0a3d91-#0e9aa7' "$2"
}

caption_for() { # <locale> <slot>
  case "$1:$2" in
    en:01) echo "Discover a new country every day" ;;
    en:02) echo "Browse 250 countries and territories" ;;
    en:03) echo "Capital, currency, languages and more" ;;
    en:04) echo "See every country on the map" ;;
    en:05) echo "Test your geography knowledge" ;;
    en:06) echo "Save the countries you love" ;;
    en:07) echo "Compare countries side by side" ;;
    en:08) echo "Light and dark themes" ;;
    pl:01) echo "Odkrywaj nowy kraj każdego dnia" ;;
    pl:02) echo "Przeglądaj 250 krajów i terytoriów" ;;
    pl:03) echo "Stolica, waluta, języki i wiele więcej" ;;
    pl:04) echo "Zobacz każdy kraj na mapie" ;;
    pl:05) echo "Sprawdź swoją wiedzę o świecie" ;;
    pl:06) echo "Zapisuj ulubione kraje" ;;
    pl:07) echo "Porównuj kraje obok siebie" ;;
    es:01) echo "Descubre un país nuevo cada día" ;;
    es:02) echo "Explora 250 países y territorios" ;;
    es:03) echo "Capital, moneda, idiomas y mucho más" ;;
    es:04) echo "Mira cada país en el mapa" ;;
    es:05) echo "Pon a prueba tu geografía" ;;
    es:06) echo "Guarda los países que te gustan" ;;
    es:07) echo "Compara países lado a lado" ;;
    fr:01) echo "Découvrez un nouveau pays chaque jour" ;;
    fr:02) echo "Explorez 250 pays et territoires" ;;
    fr:03) echo "Capitale, monnaie, langues et plus encore" ;;
    fr:04) echo "Voyez chaque pays sur la carte" ;;
    fr:05) echo "Testez vos connaissances en géographie" ;;
    fr:06) echo "Gardez vos pays préférés" ;;
    fr:07) echo "Comparez les pays côte à côte" ;;
    de:01) echo "Entdecke jeden Tag ein neues Land" ;;
    de:02) echo "Erkunde 250 Länder und Gebiete" ;;
    de:03) echo "Hauptstadt, Währung, Sprachen und mehr" ;;
    de:04) echo "Sieh jedes Land auf der Karte" ;;
    de:05) echo "Teste dein Geografiewissen" ;;
    de:06) echo "Speichere deine Lieblingsländer" ;;
    de:07) echo "Vergleiche Länder direkt nebeneinander" ;;
    *) return 1 ;;
  esac
}

# slot -> output name and raw file
slot_name() {
  case $1 in
    01) echo "phone-01-home 01-home" ;;
    02) echo "phone-02-explore 02-explore" ;;
    03) echo "phone-03-details 03-details" ;;
    04) echo "phone-04-map 05-map" ;;
    05) echo "phone-05-quiz 06-quiz" ;;
    06) echo "phone-06-favorites 07-favorites" ;;
    07) echo "phone-07-compare 08-compare" ;;
    08) echo "phone-08-dark 10-dark-home" ;;
  esac
}

for dir in "$RAW_ROOT"/*/; do
  loc=$(basename "$dir")
  mkdir -p "$OUT_ROOT/$loc"
  for slot in 01 02 03 04 05 06 07 08; do
    set -- $(slot_name "$slot")
    out=$1 raw=$2
    [ -f "$dir/$raw.png" ] || continue
    cap=$(caption_for "$loc" "$slot") || continue
    prepare_raw "$raw" "$dir/$raw.png" "$WORK/prep.png"
    phone "$WORK/prep.png" "$WORK/phone.png" "$SHOT_W"
    gradient "${W}x${H}" "$WORK/bg.png"
    magick -background none -fill white -font "$FONT" -pointsize 72 -gravity center \
      -size 940x230 caption:"$cap" "$WORK/cap.png"
    magick "$WORK/bg.png" \
      "$WORK/cap.png" -gravity north -geometry +0+60 -composite \
      "$WORK/phone.png" -gravity south -geometry +0+24 -composite \
      -strip -quality 92 "$OUT_ROOT/$loc/$out.jpg"
    echo "$loc/$out.jpg"
  done
done

# Feature graphic 1024x500 (English raw captures)
EN="$RAW_ROOT/en"
if [ -f "$EN/01-home.png" ] && [ -f "$EN/02-explore.png" ]; then
  prepare_raw 02-explore "$EN/02-explore.png" "$WORK/fg-explore.png"
  phone "$EN/01-home.png" "$WORK/fg-a.png" 200
  phone "$WORK/fg-explore.png" "$WORK/fg-b.png" 200
  magick -size 1024x500 -define gradient:angle=150 gradient:'#0a3d91-#0e9aa7' "$WORK/fg-bg.png"
  magick "$HERE/../../assets/world.png" -resize 120x120 \
    \( +clone -alpha extract -fill black -colorize 100 -fill white \
    -draw "roundrectangle 0,0 119,119 28,28" \) \
    -alpha off -compose CopyOpacity -composite "$WORK/fg-icon.png"
  magick -background none -fill white -font "$FONT" -pointsize 50 -gravity west \
    label:"World Explorer" "$WORK/fg-name.png"
  magick -background none -fill '#d6f1f5' -font "$FONT" -pointsize 31 -gravity northwest \
    -size 470x130 caption:"Countries, flags, maps and geography quizzes" "$WORK/fg-tag.png"
  magick "$WORK/fg-bg.png" \
    "$WORK/fg-icon.png" -geometry +56+74 -composite \
    "$WORK/fg-name.png" -geometry +196+95 -composite \
    "$WORK/fg-tag.png" -geometry +58+240 -composite \
    "$WORK/fg-a.png" -geometry +596+40 -composite \
    "$WORK/fg-b.png" -geometry +790+112 -composite \
    -alpha off -strip "$OUT_ROOT/feature-graphic.png"
  echo "feature-graphic.png"
fi

# README screenshots (set README_SHOTS_DIR=assets/screenshots): 400 px wide, 128-colour PNG
if [ -n "${README_SHOTS_DIR:-}" ] && [ -d "$EN" ]; then
  for pair in explore:02-explore map:05-map quiz:06-quiz settings:09-settings; do
    name=${pair%%:*} raw=${pair##*:}
    prepare_raw "$raw" "$EN/$raw.png" "$WORK/readme.png"
    magick "$WORK/readme.png" -resize 400x -colors 128 -dither FloydSteinberg -strip \
      PNG8:"$README_SHOTS_DIR/$name.png"
    echo "$README_SHOTS_DIR/$name.png"
  done
fi
