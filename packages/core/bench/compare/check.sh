#!/bin/sh
# Run from packages/core after building. Keep both real builds intact.
set -eu
mkdir -p .cache
dir=$(mktemp -d .cache/compare.XXXXXX)
mkdir -p "$dir/bench/compare" "$dir/.cache/core-base" "$dir/dist"
cp bench/compare/*.mjs "$dir/bench/compare/"
cp dist/index.js "$dir/.cache/core-base/"
sed 's/frame.run(userCb, frame.state);/frame.run(userCb, typeof frame.state === "number" ? String(frame.state) : frame.state);/' dist/index.js > "$dir/dist/index.js"

for script in fuzz fuzzAsync; do
  status=0
  node "$dir/bench/compare/$script.mjs" 1 1 > "$dir/$script.log" || status=$?
  if [ "$status" != 1 ] || ! grep -q 'FUZZ FAIL: 1/1 differ' "$dir/$script.log"; then
    cat "$dir/$script.log"
    exit 1
  fi
  echo "$script detected the changed subscriber value"
done
