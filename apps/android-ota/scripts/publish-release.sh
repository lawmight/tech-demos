#!/usr/bin/env bash
set -euo pipefail

tag="android-ota"
apk="${1:?usage: publish-release.sh APK VERSION_JSON INDEX_HTML QR_PNG}"
version_json="${2:?}"
index_html="${3:?}"
qr_png="${4:?}"
incoming_code="${VERSION_CODE:?VERSION_CODE is required}"
manifest_url="https://github.com/${GITHUB_REPOSITORY:-lawmight/tech-demos}/releases/download/${tag}/version.json"

if ! gh release view "$tag" >/dev/null 2>&1; then
  gh release create "$tag" \
    --title "Android OTA" \
    --notes "Rolling latest signed APK for apps/android-ota." \
    --latest=false
fi

published_code=""
if curl -fsSL "$manifest_url" -o /tmp/published-version.json; then
  published_code=$(jq -r '.versionCode // empty' /tmp/published-version.json)
fi
if [ -n "$published_code" ] && [ "$published_code" -gt "$incoming_code" ]; then
  echo "Skipping publish: release already has versionCode $published_code"
  exit 0
fi

backup="$(mktemp -d)"
restore_needed=0
for asset in ota-demo.apk version.json index.html qr.png; do
  if gh release download "$tag" --pattern "$asset" --dir "$backup" >/dev/null 2>&1; then
    restore_needed=1
  fi
done

restore_backup() {
  if [ "$restore_needed" -eq 1 ]; then
    echo "Restoring the previous release assets"
    gh release upload "$tag" "$backup"/* --clobber || true
  fi
}

if ! gh release upload "$tag" "$apk" --clobber; then
  restore_backup
  exit 1
fi
if ! gh release upload "$tag" "$index_html" "$qr_png" --clobber; then
  restore_backup
  exit 1
fi
if ! gh release upload "$tag" "$version_json" --clobber; then
  restore_backup
  exit 1
fi
