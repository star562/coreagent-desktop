#!/usr/bin/env bash
set -euo pipefail

VERSION="${CORECONA_NODE_VERSION:-24.22.3}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VENDOR="$ROOT/vendor"
TARGET="$VENDOR/node"
ARCH="$(uname -m)"
SYSTEM="$(uname -s)"

case "$ARCH" in
  arm64) NODE_ARCH="arm64" ;;
  x86_64) NODE_ARCH="x64" ;;
  *)
    echo "Unsupported architecture: $ARCH" >&2
    exit 1
    ;;
esac

case "$SYSTEM" in
  Darwin)
    NODE_OS="darwin"
    ARCHIVE_EXT="tar.xz"
    NODE_BIN="$TARGET/bin/node"
    ;;
  Linux)
    NODE_OS="linux"
    ARCHIVE_EXT="tar.xz"
    NODE_BIN="$TARGET/bin/node"
    ;;
  MINGW* | MSYS* | CYGWIN*)
    NODE_OS="win"
    ARCHIVE_EXT="zip"
    NODE_BIN="$TARGET/node.exe"
    ;;
  *)
    echo "Unsupported operating system: $SYSTEM" >&2
    exit 1
    ;;
esac

if [[ -x "$NODE_BIN" && "$("$NODE_BIN" --version)" == "v${VERSION}" ]]; then
  "$NODE_BIN" --version
  exit 0
fi

NAME="node-v${VERSION}-${NODE_OS}-${NODE_ARCH}"
URL="https://nodejs.org/dist/v${VERSION}/${NAME}.${ARCHIVE_EXT}"
STAGING="$VENDOR/.node-staging-${VERSION}-${NODE_OS}-${NODE_ARCH}"
mkdir -p "$VENDOR"
rm -rf "$STAGING"
mkdir -p "$STAGING"
trap 'rm -rf "$STAGING"' EXIT
curl --fail --location --retry 3 "$URL" --output "$STAGING/${NAME}.${ARCHIVE_EXT}"
tar -xf "$STAGING/${NAME}.${ARCHIVE_EXT}" -C "$STAGING"
if [[ -e "$TARGET" ]]; then
  mv "$TARGET" "$STAGING/previous"
fi
mv "$STAGING/$NAME" "$TARGET"
"$NODE_BIN" --version
