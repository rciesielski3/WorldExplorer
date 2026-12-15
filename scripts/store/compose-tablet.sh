#!/usr/bin/env bash
# Builds the Google Play tablet screenshots (landscape 16:9) from raw tablet emulator captures.
# Needs ImageMagick 7 (`magick`) only.
#
# usage: scripts/store/compose-tablet.sh <raw-root> [out-root]
#   <raw-root>/<locale>/{01-home,02-explore,03-details,05-map,06-quiz,07-favorites,08-compare}.png
#   out-root defaults to store/graphics; writes <out-root>/tablet-7/<locale>/ (1920x1080) and
#   <out-root>/tablet-10/<locale>/ (2560x1440), JPEG q92.
#
# Raw captures are 2560x1600 landscape `adb exec-out screencap -p` PNGs (wm size 2560x1600,
# wm density 320, demo status bar). The debug build shows an AdMob test banner above the nav bar
# (explore, quiz selection) or at the bottom (details, quiz); cover_banner repaints only that strip
# with the screen's own background.
set -euo pipefail

RAW_ROOT=${1:?usage: compose-tablet.sh <raw-root> [out-root]}
OUT_ROOT=${2:-store/graphics}
HERE=$(cd "$(dirname "$0")" && pwd)
FONT="$HERE/fonts/Inter-Bold.ttf"
# shellcheck source=captions.sh
. "$HERE/captions.sh"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

RW=2560 # raw width
RH=1600 # raw height

# cover_banner <in> <out> <patch-top> <patch-bottom> <ref-top> <ref-bottom>
cover_banner() {
  local in=$1 out=$2 y0=$3 y1=$4 rt=$5 rb=$6
  local h=$((y1 - y0))
  magick "$in" \
    \( -clone 0 -crop "${RW}x3+0+${rt}" +repage -scale "${RW}x1!" -blur 0x6 \) \
    \( -clone 0 -crop "${RW}x3+0+${rb}" +repage -scale "${RW}x1!" -blur 0x6 \) \
    -delete 0 -append +repage -filter triangle -resize "${RW}x${h}!" "$WORK/patch.png"
  magick "$in" "$WORK/patch.png" -geometry "+0+${y0}" -composite "$out"
}

prepare_raw() { # <name> <in> <out>
  case "$1" in
    02-explore) cover_banner "$2" "$3" 1164 1362 1156 1368 ;;
    03-details | 06-quiz) cover_banner "$2" "$3" 1314 1536 1306 1540 ;;
    *) cp "$2" "$3" ;;
  esac
}

# tablet <png-2560x1600> <out> <width>: rounded screenshot in a dark bezel with a soft shadow
tablet() {
  local in=$1 out=$2 w=$3
  local h=$((w * RH / RW))
  local r=$((w * 28 / 1280)) bz=$((w * 14 / 1280))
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

slot_name() { # slot -> "<output name> <raw name>"
  case $1 in
    01) echo "tablet-01-home 01-home" ;;
    02) echo "tablet-02-explore 02-explore" ;;
    03) echo "tablet-03-details 03-details" ;;
    04) echo "tablet-04-map 05-map" ;;
    05) echo "tablet-05-quiz 06-quiz" ;;
    06) echo "tablet-06-favorites 07-favorites" ;;
    07) echo "tablet-07-compare 08-compare" ;;
  esac
}

# slide <tablet-png> <caption> <out> <width> <height>: layout designed at 1920x1080, scaled by width
slide() {
  local in=$1 cap=$2 out=$3 W=$4 H=$5
  local k=$W # scale numerator, denominator 1920
  local tw=$((1280 * k / 1920))
  tablet "$in" "$WORK/tab.png" "$tw"
  magick -size "${W}x${H}" -define gradient:angle=160 gradient:'#0a3d91-#0e9aa7' "$WORK/bg.png"
  magick -background none -fill white -font "$FONT" -pointsize $((64 * k / 1920)) -gravity center \
    -size "$((1700 * k / 1920))x$((120 * k / 1920))" caption:"$cap" "$WORK/cap.png"
  magick "$WORK/bg.png" \
    "$WORK/cap.png" -gravity north -geometry "+0+$((64 * k / 1920))" -composite \
    "$WORK/tab.png" -gravity south -geometry "+0+$((20 * k / 1920))" -composite \
    -strip -quality 92 "$out"
}

for dir in "$RAW_ROOT"/*/; do
  loc=$(basename "$dir")
  for slot in 01 02 03 04 05 06 07; do
    set -- $(slot_name "$slot")
    out=$1 raw=$2
    [ -f "$dir/$raw.png" ] || continue
    cap=$(caption_for "$loc" "$slot") || continue
    prepare_raw "$raw" "$dir/$raw.png" "$WORK/prep.png"
    for pair in tablet-7:1920:1080 tablet-10:2560:1440; do
      IFS=: read -r folder sw sh <<<"$pair"
      mkdir -p "$OUT_ROOT/$folder/$loc"
      slide "$WORK/prep.png" "$cap" "$OUT_ROOT/$folder/$loc/$out.jpg" "$sw" "$sh"
      echo "$folder/$loc/$out.jpg"
    done
  done
done
