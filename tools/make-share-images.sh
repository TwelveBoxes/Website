#!/usr/bin/env bash
# Makes the pictures shown when a link to the site is shared (assets/share/*.png, 1200 x 630).
# Each sheet's picture is the sheet at ?card; the home page's is the home page itself, as visitors
# see it (?public), with unfinished sheets shown as "Coming soon". While only the Bible sheet is
# live, the home and About pages use bible.png instead, so home.png is not shown anywhere.
# Remake them after a sheet changes, since each picture shows the sheet's version.
#
# Needs: the local server running at http://localhost:8123 (the "site" entry in
# .claude/launch.json), and Google Chrome. Run it from Git Bash in the repository's folder:
#   bash tools/make-share-images.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p assets/share
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
PROFILE="$(cygpath -w "$TEMP")\\twelve-shot"
# Start from an empty profile each time, so Chrome cannot reuse an old copy of a page or stylesheet.
rm -rf "$TEMP/twelve-shot"
for p in bible history gospels church revelation church-history teachings help worship apologetics evangelism tribes disciples nations gates feasts temple breastpiece parables prophecies home; do
  if [ "$p" = home ]; then url="http://localhost:8123/?public"; else url="http://localhost:8123/$p/?card"; fi
  out="$(cygpath -w "$PWD/assets/share/$p.png")"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1200,630 --virtual-time-budget=8000 --user-data-dir="$PROFILE" \
    --screenshot="$out" "$url" >/dev/null 2>&1
  echo "$p"
done

# The pictures on the home page (assets/pages/*.webp): each finished sheet as its poster (?poster),
# in color, and in dark ink for visitors whose browser is in dark mode (-dark.webp). The Bible's is larger, since it stands at the top of the page. Add a sheet here when it
# is finished (LIVE in assets/site.js).
mkdir -p assets/pages
for p in bible history gospels church revelation church-history tribes disciples nations gates feasts temple breastpiece parables prophecies teachings help worship apologetics evangelism; do
  if [ "$p" = bible ]; then size=1000,1500; else size=500,750; fi
  for ink in color dark; do
    if [ "$ink" = dark ]; then name="$p-dark"; else name="$p"; fi
    "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
      --window-size=$size --virtual-time-budget=8000 --user-data-dir="$PROFILE" \
      --screenshot="$(cygpath -w "$PWD/assets/pages/$name.webp")" "http://localhost:8123/$p/?poster&ink=$ink" >/dev/null 2>&1
    echo "pages/$name"
  done
done
