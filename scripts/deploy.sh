#!/usr/bin/env bash
# Runs on the server after the image is built. Replaces the two copies of the
# app one at a time, so there is always one answering. If the new version
# doesn't start, it stops there and visitors stay on the old one.
set -euo pipefail
cd "$(dirname "$0")/.."
ENV_FILE="${ENV_FILE:-.env.production}"
# Caddy serves these when an open tab asks for a file from an older version.
OLD_FILES="${OLD_FILES:-/srv/bible-static}"

answers() {
  curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$1/api/health" &&
    curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$1/login"
} 2>/dev/null

replace() { # service container port
  echo "Replacing $1"
  # Caddy checks every second and stops sending visitors here.
  docker exec "$2" touch /tmp/leaving 2>/dev/null || true
  sleep 5
  if ! docker compose --env-file "$ENV_FILE" up -d --no-deps --force-recreate "$1"; then
    docker exec "$2" rm -f /tmp/leaving || true # the old copy goes back to work
    echo "$1 could not be replaced"
    exit 1
  fi
  for _ in $(seq 60); do
    if answers "$3"; then
      sleep 3 # so Caddy has seen it too
      echo "$1 is up"
      return
    fi
    sleep 1
  done
  docker logs --tail 40 "$2" || true
  echo "$1 did not start"
  exit 1
}

copy=$(docker create bible-database:app)
trap 'docker rm "$copy" >/dev/null' EXIT
mkdir -p "$OLD_FILES/_next/static"
docker cp -q "$copy:/app/.next/static/." "$OLD_FILES/_next/static/"
chmod -R a+rX "$OLD_FILES"
find "$OLD_FILES/_next/static" -type f -mtime +30 -delete

if answers 3001; then
  replace app-standby bible-database-standby 3011
  replace app bible-database-app 3001
else
  # The main copy is already down, so leave the standby alone until it's back.
  replace app bible-database-app 3001
  replace app-standby bible-database-standby 3011
fi
