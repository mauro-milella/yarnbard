#!/bin/sh
# Builds the app and runs every check at once, each one on its own server and folder.
# T is the folder for temporary files. One line per check comes out, and the details of those that fail.
cd "$(dirname "$0")/.." || exit 1
export T="${T:-/tmp/yarnbard-tests}" PATH="$HOME/.blood/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
export PROGRAM="${PROGRAM:-$T/yarnbard-dev}"
rm -rf "$T/runs"; mkdir -p "$T/runs"
blood build --dev -o "$PROGRAM" || exit 1

# run NAME PORT seed|empty COMMAND...
run() {
  name=$1; export PORT=$2; worlds="$T/runs/$name-worlds"; mkdir -p "$worlds"
  sh tests/serve.sh "$worlds"
  [ "$3" = seed ] && python3 tests/server/seed.py "$worlds"
  shift 3
  if WORLDS="$worlds" timeout "${LIMIT:-115}" "$@" > "$T/runs/$name.log" 2>&1; then echo "ok   $name"
  else echo "FAIL $name"; touch "$T/runs/failed"; sed 's/^/     /' "$T/runs/$name.log" | head -20; fi
  kill "$(cat "$T/pid-$PORT")"
}

if blood test > "$T/runs/unit.log" 2>&1; then echo "ok   unit"; else echo "FAIL unit"; touch "$T/runs/failed"; tail -30 "$T/runs/unit.log"; fi &
port=8140
for name in worlds regressions actions generator languages table; do
  port=$((port + 1)); run "$name" $port empty python3 "tests/server/$name.py" "$T/runs/$name-worlds" &
done
run startup 8149 empty sh -c 'python3 tests/server/startup.py before && sh tests/serve.sh "$WORLDS" && python3 tests/server/startup.py after' &
port=8150
for name in pages editing editing_conflicts notices generator shared_table; do
  port=$((port + 1)); run "browser-$name" $port seed node "tests/browser/$name.mjs" &
done
wait
port=8160
for language in en it; do
  export LANGUAGE=$language
  run "words-$language" $((port + 1)) seed node tests/browser/words.mjs &
  run "tour-next-$language" $((port + 2)) seed node tests/browser/tour_next.mjs &
  run "tour-mouse-$language" $((port + 3)) seed node tests/browser/tour.mjs mouse 1360 860 &
  run "tour-phone-$language" $((port + 4)) seed node tests/browser/tour.mjs mouse 390 844 &
  port=$((port + 4))
done
DISASTERS=1 LIMIT=200 LANGUAGE=en run tour-disasters 8170 seed node tests/browser/tour.mjs next 1360 860 &
wait
[ ! -e "$T/runs/failed" ]
