#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="$ROOT/CoreAgent-Dark-v2.png"
BUILD="$ROOT/apps/desktop/build"
ICNS="$BUILD/CoreAgent.icns"
ICO="$BUILD/CoreAgent.ico"
PNG="$BUILD/CoreAgent.png"
HELPER="$ROOT/scripts/prepare_icon_source.py"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "App icon generation currently requires macOS (sips/iconutil)." >&2
  exit 1
fi

if ! python3 -c 'import PIL, numpy' >/dev/null 2>&1; then
  echo "python3 with Pillow and numpy is required to clean the icon background." >&2
  exit 1
fi

fresh=1
for artifact in "$ICNS" "$ICO" "$PNG"; do
  if [[ ! -f "$artifact" || "$artifact" -ot "$SOURCE" || "$artifact" -ot "$HELPER" || "$artifact" -ot "$0" ]]; then
    fresh=0
  fi
done
if [[ "$fresh" == 1 ]]; then
  echo "$ICNS"
  exit 0
fi

TEMP_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/coreagent-iconset.XXXXXX")"
ICONSET="$TEMP_ROOT/CoreAgent.iconset"
trap 'rm -rf "$TEMP_ROOT"' EXIT

mkdir -p "$ICONSET"
python3 "$HELPER" "$SOURCE" "$BUILD" "$ICONSET"

find "$ICONSET" -name '._*' -delete
iconutil -c icns "$ICONSET" -o "$ICNS"

echo "$ICNS"
