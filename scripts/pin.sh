#!/usr/bin/env bash
# Prints the SHA-256 of dist/index.js in the package that CI published for a commit.
set -euo pipefail
curl -sSfL "https://pkg.pr.new/@reatom/core@$1" | tar xzO package/dist/index.js | shasum -a 256 | cut -d' ' -f1
