#!/usr/bin/env bash
set -euo pipefail

missing=()
for name in ANDROID_OTA_KEYSTORE_BASE64 ANDROID_OTA_KEYSTORE_PASSWORD ANDROID_OTA_KEY_ALIAS ANDROID_OTA_KEY_PASSWORD; do
  if [ -z "${!name:-}" ]; then
    missing+=("$name")
  fi
done

if [ "${#missing[@]}" -gt 0 ]; then
  echo "Missing GitHub Actions secrets: ${missing[*]}"
  echo "Add those four secrets on lawmight/tech-demos, then rerun this workflow."
  exit 1
fi

dest="${ANDROID_OTA_KEYSTORE_PATH:-$PWD/release.jks}"
echo "$ANDROID_OTA_KEYSTORE_BASE64" | base64 -d > "$dest"
export ANDROID_OTA_KEYSTORE_PATH="$dest"
echo "Decoded release keystore to $dest"
