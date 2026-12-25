#!/bin/sh
# Render the artefact that ships, never the working tree.
#   tools/render.sh 390:844 '#/gov/latakia' out.png [1440:900 '#/' out2.png ...]
# It stamps, zips, extracts the zip into a clean directory, serves that
# directory, and prints the sha256 of what it served, so "I rendered it" means
# "I rendered the bytes in the zip".
set -e
ROOT=/workspace/atlas/night
OUT=${OUT:-/tmp/render}
PORT=${PORT:-9099}
rm -rf "$OUT"; mkdir -p "$OUT/site"
cd "$ROOT"
node tools/i18n-build.js >/dev/null 2>&1 || true
node tools/assets-build.js >/dev/null
node tools/stamp.js
rm -f "$OUT/site.zip"
zip -qr "$OUT/site.zip" . -x '.git/*'
cd "$OUT/site" && unzip -q "$OUT/site.zip"
echo "served artefact:"; sha256sum app.js base.css index.html | sed 's/^/  /'
python3 -m http.server "$PORT" -d "$OUT/site" >/dev/null 2>&1 &
PID=$!
sleep 1
while [ $# -ge 3 ]; do
  SIZE=$1; ROUTE=$2; SHOT=$3; shift 3
  W=${SIZE%%:*}; H=${SIZE##*:}
  google-chrome-stable --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage \
    --hide-scrollbars --user-data-dir="$(mktemp -d)" --window-size="$W,$H" \
    --virtual-time-budget=18000 --screenshot="$SHOT" \
    "http://127.0.0.1:$PORT/?v=$(date +%s)$ROUTE" >/dev/null 2>&1
  echo "rendered $ROUTE at $SIZE -> $SHOT"
done
kill $PID 2>/dev/null
