#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/artifacts/emulator}"
mkdir -p "$out"

export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"

adb wait-for-device
adb shell getprop sys.boot_completed | grep -q 1

keystore="$root/emulator.jks"
if [ ! -f "$keystore" ]; then
  keytool -genkeypair -keystore "$keystore" -alias ota -keyalg RSA -keysize 2048 \
    -validity 3650 -storepass emulator -keypass emulator -dname "CN=OTA Demo Emulator"
fi

export ANDROID_OTA_KEYSTORE_PATH="$keystore"
export ANDROID_OTA_KEYSTORE_PASSWORD=emulator
export ANDROID_OTA_KEY_ALIAS=ota
export ANDROID_OTA_KEY_PASSWORD=emulator
export ALLOW_CLEARTEXT=true
export UPDATE_MANIFEST_URL="http://10.0.2.2:8765/version.json"
export GIT_SHA="${GIT_SHA:-emulator}"
export BUILT_AT="${BUILT_AT:-emulator}"

server_pid=""
record_pid=""
cleanup() {
  if [ -n "$record_pid" ]; then
    kill "$record_pid" >/dev/null 2>&1 || true
  fi
  if [ -n "$server_pid" ]; then
    kill "$server_pid" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

build_apk() {
  local code="$1"
  local dest="$2"
  (
    cd "$root"
    ./gradlew --no-daemon assembleRelease --quiet \
      -PVERSION_CODE="$code" \
      -PVERSION_NAME="1.0.$code"
  )
  cp "$root/app/build/outputs/apk/release/app-release.apk" "$dest"
}

apk_n="$out/ota-demo-n.apk"
apk_n1="$out/ota-demo-n1.apk"
build_apk 1 "$apk_n"
build_apk 2 "$apk_n1"

serve="$out/www"
mkdir -p "$serve"
cp "$apk_n1" "$serve/ota-demo.apk"
"$root/scripts/write-version-json.sh" "$serve/version.json" 2 "1.0.2" "emulator" \
  "http://10.0.2.2:8765/ota-demo.apk" "emulator-n1"

bun "$root/scripts/serve-dir.ts" "$serve" 8765 >"$out/http.log" 2>&1 &
server_pid=$!

adb uninstall dev.techdemos.ota >/dev/null 2>&1 || true
adb install -r "$apk_n"
adb shell appops set dev.techdemos.ota REQUEST_INSTALL_PACKAGES allow

adb shell screenrecord --time-limit 45 /sdcard/update-loop.mp4 >/dev/null 2>&1 &
record_pid=$!
sleep 1

adb shell am start -n dev.techdemos.ota/.MainActivity
sleep 1
adb exec-out screencap -p > "$out/01-build-n.png"

deadline=$((SECONDS + 40))
saw_prompt=0
while [ "$SECONDS" -lt "$deadline" ]; do
  adb shell uiautomator dump /sdcard/window_dump.xml >/dev/null
  adb pull /sdcard/window_dump.xml "$out/window_dump.xml" >/dev/null
  if grep -Eq 'package="com.android.packageinstaller"|Do you want to update this app|Do you want to install' "$out/window_dump.xml"; then
    saw_prompt=1
    break
  fi
  sleep 1
done

adb exec-out screencap -p > "$out/02-install-prompt.png"
sleep 3

kill "$record_pid" >/dev/null 2>&1 || true
record_pid=""
sleep 1
adb pull /sdcard/update-loop.mp4 "$out/update-loop.mp4" >/dev/null

if [ "$saw_prompt" -ne 1 ]; then
  echo "Did not reach the system install prompt"
  cat "$out/window_dump.xml" || true
  exit 1
fi

echo "Emulator proof reached the install prompt"
