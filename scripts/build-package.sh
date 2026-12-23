#!/usr/bin/env bash
# Builds one file of a package that CI does not publish, from the source of one commit.
# Usage: scripts/build-package.sh <clean checkout of reatom> <commit> <package> <file>
# Example: scripts/build-package.sh ../reatom 425dbac9 lit index.js
# Writes packages/<package>/<commit>/<file> and prints its SHA-256 for core/prs/<number>.js.
set -euo pipefail
checkout=$1 package=$3 file=$4
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$checkout"
test -z "$(git status --porcelain)" || { echo "The checkout has changes" >&2; exit 1; }
git fetch -q origin
commit="$(git rev-parse --verify "$2^{commit}")"
git checkout -q "$commit"
test "$(git rev-parse HEAD)" = "$commit"
# The dependencies of exactly this commit. This also builds @reatom/core.
pnpm install --frozen-lockfile >/dev/null
rm -f "packages/$package/dist/$file"
pnpm --filter "@reatom/$package" run build >/dev/null
target="$here/packages/$package/$commit"
mkdir -p "$target"
# The page holds one file, so the file must not import others from its folder.
if grep -qE "^(import|export) .*from ['\"]\./" "packages/$package/dist/$file"; then
  echo "$file imports other files of the package" >&2
  exit 1
fi
cp "packages/$package/dist/$file" "$target/$file"
echo "$package $commit $file $(shasum -a 256 "$target/$file" | cut -d' ' -f1)"
