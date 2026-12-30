#!/bin/sh
# Creates the Siji Host release key, once: the keystore at ~/.android/siji-release.jks (or
# SIJI_KEYSTORE) and its random password in the macOS Keychain (service siji-release).
# Back up both, outside the repo: an update signed with another key does not install over the
# app, so losing them means every user has to uninstall Siji Host first.
set -eu

keystore=${SIJI_KEYSTORE:-$HOME/.android/siji-release.jks}
if [ -e "$keystore" ]; then
  echo "$keystore already exists; it is the release key, keep it." >&2
  exit 1
fi
if security find-generic-password -s siji-release >/dev/null 2>&1; then
  echo "The Keychain already holds a siji-release password; remove it only if its key is gone." >&2
  exit 1
fi

# Through the environment and stdin only, never in a command line other processes can read.
SIJI_KEY_PASS=$(openssl rand -hex 24)
export SIJI_KEY_PASS
keytool -genkeypair -keystore "$keystore" -storepass:env SIJI_KEY_PASS -keypass:env SIJI_KEY_PASS \
  -alias siji -dname "CN=Siji Host" -keyalg RSA -keysize 4096 -validity 10000 >/dev/null
chmod 600 "$keystore"
printf 'add-generic-password -a siji -s siji-release -w "%s"\n' "$SIJI_KEY_PASS" | security -i >/dev/null
if ! security find-generic-password -s siji-release >/dev/null 2>&1; then
  rm -f "$keystore"
  echo "Could not save the password in the Keychain; no key was kept." >&2
  exit 1
fi
echo "Release key: $keystore (password in the Keychain, service siji-release). Back up both."
