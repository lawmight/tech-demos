#!/usr/bin/env bash
set -euo pipefail

tag="android-ota"
apk="${1:?usage: publish-release.sh APK VERSION_JSON INDEX_HTML QR_PNG}"
version_json="${2:?}"
index_html="${3:?}"
qr_png="${4:?}"

if ! gh release view "$tag" >/dev/null 2>&1; then
  gh release create "$tag" \
    --title "Android OTA" \
    --notes "Rolling latest signed APK for apps/android-ota." \
    --latest=false
fi

gh release upload "$tag" "$apk" "$version_json" "$index_html" "$qr_png" --clobber
