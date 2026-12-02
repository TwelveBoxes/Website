#!/usr/bin/env bash
# Writes the site's font files out as text (assets/fonts/font-data.js), so a saved image can carry
# the fonts even when a page is opened from disk. Remake it whenever a .woff2 file changes.
# Run it from Git Bash in the repository's folder:
#   bash tools/make-font-data.sh
set -e
cd "$(dirname "$0")/../assets/fonts"
{
  echo "// The site's fonts as text, for saved images (see embeddedFonts in assets/twelve.js). A page opened"
  echo "// from disk may not read the font files themselves, but it can load this script. Made from the"
  echo "// .woff2 files beside it by tools/make-font-data.sh: for each file, its name and its base64 text."
  echo "window.TWELVE_FONT_DATA = {"
  for f in *.woff2; do printf '  "%s": "%s",\n' "${f%.woff2}" "$(base64 -w0 "$f")"; done
  echo "};"
} > font-data.js
echo "wrote assets/fonts/font-data.js"
