#!/usr/bin/env bash
# Create the two logins for one household and print what to type into the app and into WLED.
#   ./add-household.sh home1
# - "home1"       : the app (pairing secret). May only SEND commands to pixellab/home1/api
#                   and READ whether the lights are online.
# - "home1-wled"  : the lights. May use pixellab/home1/... only.
set -euo pipefail
cd "$(dirname "$0")"
home="${1:-}"
if [[ ! "$home" =~ ^[a-z0-9-]{3,18}$ ]]; then
  echo "Usage: ./add-household.sh <code>   (3-18 characters: a-z, 0-9, -; WLED topics max 32 characters)"; exit 1
fi
compose="${COMPOSE_FILE:-docker-compose.yml}"
conf=mosquitto/config
touch "$conf/passwd" "$conf/acl"
if grep -q "^user $home\$" "$conf/acl"; then echo "Household '$home' already exists."; exit 1; fi

rand() { LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24; }
app_secret=$(rand)
wled_secret=$(rand)

# mosquitto_passwd hashes the passwords; run it inside the Mosquitto image so nothing else is needed.
docker compose -f "$compose" run -T --rm --no-deps --entrypoint sh mosquitto -c "
  mosquitto_passwd -b /mosquitto/config/passwd '$home' '$app_secret' &&
  mosquitto_passwd -b /mosquitto/config/passwd '$home-wled' '$wled_secret' &&
  chown mosquitto:mosquitto /mosquitto/config/passwd /mosquitto/config/acl &&
  chmod 0700 /mosquitto/config/passwd /mosquitto/config/acl"

docker compose -f "$compose" run -T --rm --no-deps --entrypoint sh mosquitto -c "cat >> /mosquitto/config/acl" <<ACL

# --- household: $home ---
user $home
topic write pixellab/$home/api
topic read pixellab/$home/status

user $home-wled
topic readwrite pixellab/$home/#
ACL

# Tell a running Mosquitto to reload its users (no restart needed).
docker compose -f "$compose" kill -s HUP mosquitto >/dev/null 2>&1 || true

cat <<INFO

Household "$home" created.

In Pixel Lab → Settings → 🌍 Anywhere:
  Household code : $home
  Pairing secret : $app_secret

In WLED → Config → Sync Interfaces → MQTT:
  Enable MQTT    : ✓
  Broker         : (your relay address, e.g. mqtt.sidira.ai)
  Port           : 1883
  Username       : $home-wled
  Password       : $wled_secret
  Client ID      : (leave as it is)
  Device Topic   : pixellab/$home
  Group Topic    : pixellab/$home/all

Keep these somewhere safe; they are not shown again.
INFO
