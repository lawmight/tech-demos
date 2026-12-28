#!/usr/bin/env bash
set -euo pipefail

out="${1:?usage: write-version-json.sh OUT VERSION_CODE VERSION_NAME SHA APK_URL BUILT_AT}"
version_code="${2:?}"
version_name="${3:?}"
sha="${4:?}"
apk_url="${5:?}"
built_at="${6:?}"

cat > "$out" <<EOF
{
  "versionCode": ${version_code},
  "versionName": "${version_name}",
  "sha": "${sha}",
  "apkUrl": "${apk_url}",
  "built_at": "${built_at}"
}
EOF
