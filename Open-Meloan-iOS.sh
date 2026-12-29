#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(git branch --show-current)" != "codex/native-ios-20261228" ]]; then
  echo "Откройте ветку codex/native-ios-20261228"; exit 1
fi
cd ios
xcodebuild -version
if command -v xcodegen >/dev/null 2>&1; then
  xcodegen generate
else
  CACHE="$HOME/Library/Caches/Meloan/XcodeGen-2.49.1"
  mkdir -p "$CACHE"
  ZIP="$CACHE/xcodegen.zip"
  SHA="85a9fc411a8d0c1679093b9cd56f6cc4d6b360758eb8a0819cc730e10730f63b"
  if ! [[ -f "$ZIP" ]] || ! printf '%s  %s\n' "$SHA" "$ZIP" | shasum -a 256 -c -; then
    TMP_ZIP="$(mktemp "$CACHE/download.XXXXXX")"
    trap 'rm -f "$TMP_ZIP"' EXIT
    curl --fail --location --show-error --retry 2 -o "$TMP_ZIP" 'https://github.com/yonaskolb/XcodeGen/releases/download/2.49.1/xcodegen.zip'
    printf '%s  %s\n' "$SHA" "$TMP_ZIP" | shasum -a 256 -c -
    mv "$TMP_ZIP" "$ZIP"
    trap - EXIT
  fi
  TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/meloan-xcodegen.XXXXXX")"
  trap 'rm -rf "$TMP_DIR"' EXIT
  unzip -q "$ZIP" -d "$TMP_DIR"
  GEN="$(find "$TMP_DIR" -type f -path '*/bin/xcodegen' -print | head -n 1)"
  [[ -n "$GEN" && -x "$GEN" ]] || { echo "Не найден XcodeGen"; exit 1; }
  "$GEN" generate
fi
open Meloan.xcodeproj
echo "Готово: выберите iPhone Simulator и нажмите Run (▶)."
