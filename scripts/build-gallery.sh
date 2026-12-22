#!/usr/bin/env bash
# Builds examples/gallery of one commit into gallery/builds/<commit>.
# Usage: scripts/build-gallery.sh <clean clone of reatom> <commit>
# The clone must have the dependencies of this commit: `pnpm install --frozen-lockfile`
# and `pnpm --filter "gallery^..." run build`.
set -euo pipefail
clone=$1
out="$(cd "$(dirname "$0")/.." && pwd)/gallery/builds"
cd "$clone"
test -z "$(git status --porcelain)" || { echo "The clone has changes" >&2; exit 1; }
git checkout -q "$2"
commit="$(git rev-parse HEAD)"
pnpm --filter gallery exec vite build --base=./ --outDir "$out/$commit" --emptyOutDir
# Only the development mode opens the 22 MB of test images, so they stay out.
git ls-files examples/gallery/src/__fixtures__ | while read -r file; do
  name="$(basename "$file")"
  rm -f -- "$out/$commit/assets/${name%.*}"-????????."${name##*.}"
done
# The rest of the build stays as it is. preview.html is its index.html with one more script.
sed 's#<head>#<head><script src="../../sample-folder.js"></script>#' \
  "$out/$commit/index.html" > "$out/$commit/preview.html"
echo "$commit"
