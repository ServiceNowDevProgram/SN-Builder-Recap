#!/usr/bin/env bash
# Builds the update set against the production Worker and publishes or refreshes the GitHub release.
# Usage: WORKER_URL=https://<prod-worker> scripts/release.sh [--prerelease]
# Run it after every change that reaches the instance app or the Worker contract, so the release never lags main.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${WORKER_URL:?Set WORKER_URL to the production Worker https URL}"
version=$(node -p "require('./instance-app/package.json').version")
tag="v${version}"
(cd instance-app && BUILDER_RECAP_ENDPOINT="$WORKER_URL" npm run build && npx now-sdk pack)
zip="instance-app/target/builder_recap_$(echo "$version" | tr . _).zip"
[ -f "$zip" ] || { echo "Missing $zip"; exit 1; }
xml="${zip%.zip}.xml"
node scripts/make-update-set.mjs "$zip" "$xml"
# Hygiene: the package must not contain the dev Worker, instance names or credentials.
if [ -n "${FORBIDDEN_PATTERN:-}" ] && cat "$xml" | grep -aEq "$FORBIDDEN_PATTERN"; then echo "Forbidden text found in $xml"; exit 1; fi
notes="Update set XML for Builder Recap ${version}. Download it, then go to System Update Sets, Retrieved Update Sets, Import Update Set from XML, upload the file, open it, Preview Update Set, then Commit Update Set. Tested on Australia and Brazil; older releases are expected to work but are untested. Built from commit $(git rev-parse --short HEAD)."
if gh release view "$tag" >/dev/null 2>&1; then
  gh release delete-asset "$tag" "$(basename "$zip")" --yes 2>/dev/null || true
  gh release upload "$tag" "$xml" --clobber
  gh release edit "$tag" --notes "$notes" ${1:-}
else
  gh release create "$tag" "$xml" --title "Builder Recap ${version}" --notes "$notes" --target main ${1:-}
fi
