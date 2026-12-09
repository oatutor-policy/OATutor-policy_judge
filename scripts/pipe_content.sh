#!/usr/bin/env bash
# Copy the Tooling's output into this fork's vendored content folder.
# Fork-local version of ~/bin/pipe_oatutor_content.sh (which hard-codes
# APP=~/OATutor-halu2). APP defaults to this repo; TOOL to ~/OATutor-Tooling.
#
# Usage: scripts/pipe_content.sh            (then: node scripts/buildStudyCoursePlans.js
#                                             and node scripts/check-content.js)
# Writes content-files/coursePlans.tooling.json; the app's coursePlans.json
# and the BKT pins are only correct after buildStudyCoursePlans.js has run.
set -euo pipefail

APP="${APP:-$(cd "$(dirname "$0")/.." && pwd)}"
TOOL="${TOOL:-$HOME/OATutor-Tooling}"

DEST="$APP/src/content-sources/oatutor"
CONTENT_POOL="$DEST/content-pool"
BKT_PARAMS="$DEST/bkt-params"

if [ -d "$TOOL/OpenStax Content" ]; then
    SRC="$TOOL/OpenStax Content"
elif [ -d "$TOOL/.OpenStax Content" ]; then
    SRC="$TOOL/.OpenStax Content"
else
    echo "Error: no OpenStax Content directory in $TOOL" >&2
    exit 1
fi

mkdir -p "$CONTENT_POOL" "$BKT_PARAMS"

echo "Cleaning old content pool in $CONTENT_POOL ..."
find "$CONTENT_POOL" -mindepth 1 -delete

echo "Copying $SRC ..."
cp -R "$SRC/." "$CONTENT_POOL/"

# Tooling course plan = INPUT of buildStudyCoursePlans.js, which writes
# $DEST/coursePlans.json (the merged study course) from it.
cp "$TOOL/coursePlans.json" "$APP/content-files/coursePlans.tooling.json"
cp "$TOOL/skillModel.json" "$DEST/skillModel.json"
# both BKT files from the same source (as upstream's pipe script)
cp "$TOOL/bktParams.json" "$BKT_PARAMS/defaultBKTParams.json"
cp "$TOOL/bktParams.json" "$BKT_PARAMS/experimentalBKTParams.json"

echo "Tooling commit: $(git -C "$TOOL" rev-parse HEAD) (put it in the content: commit message)"
echo "Done. Next: node scripts/buildStudyCoursePlans.js && node scripts/check-content.js"
