#!/usr/bin/env bash
# Stage the Windows x64 Node runtime used by the cross-built Windows package.
# The host may be macOS: node.exe is only staged, never executed here.
set -euo pipefail

VERSION="${CORECONA_NODE_VERSION:-24.22.3}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VENDOR="$ROOT/vendor"
TARGET="$VENDOR/node-win"
NAME="node-v${VERSION}-win-x64"

if [[ -f "$TARGET/node.exe" ]]; then
  echo "$TARGET/node.exe"
  exit 0
fi

mkdir -p "$VENDOR"
STAGING="$VENDOR/.node-staging-${VERSION}-win-x64"
rm -rf "$STAGING"
mkdir -p "$STAGING"
trap 'rm -rf "$STAGING"' EXIT

for URL in \
  "https://npmmirror.com/mirrors/node/v${VERSION}/${NAME}.zip" \
  "https://nodejs.org/dist/v${VERSION}/${NAME}.zip"; do
  if curl --fail --location --retry 2 --connect-timeout 20 "$URL" --output "$STAGING/${NAME}.zip"; then
    break
  fi
done
if [[ ! -f "$STAGING/${NAME}.zip" ]]; then
  echo "Could not download ${NAME}.zip from any mirror" >&2
  exit 1
fi
unzip -q "$STAGING/${NAME}.zip" -d "$STAGING"
rm -rf "$TARGET"
mv "$STAGING/$NAME" "$TARGET"
echo "$TARGET/node.exe"
