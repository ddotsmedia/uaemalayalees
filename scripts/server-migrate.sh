#!/usr/bin/env bash
# Backs up the database, then applies new docs/migrations/*.sql once each. Never prints the URL.
# Usage: server-migrate.sh APP_DIR   (needs APP_DIR/.env and APP_DIR/migrations/)
set -euo pipefail
APP_DIR=$1
BACKUP_DIR=${BACKUP_DIR:-/root/backups/uaemalayalees}
mkdir -p "$BACKUP_DIR" 2>/dev/null && [ -w "$BACKUP_DIR" ] || { BACKUP_DIR=$APP_DIR/backups; mkdir -p "$BACKUP_DIR"; }
chmod 700 "$BACKUP_DIR"

URL=$(grep -m1 '^DATABASE_URL=' "$APP_DIR/.env" | cut -d= -f2- | tr -d "\"'\r")
URL=$(printf '%s' "${URL%%\?*}" | sed -E 's#@[^@/:]+(:[0-9]+)?/#@127.0.0.1\1/#')
q() { psql "$URL" -v ON_ERROR_STOP=1 -qtA "$@"; }

# Files applied by hand before this script existed. Never add new files here.
BASELINE="networking-phase-1 networking-phase-2 networking-phase-3 release-1-community release-1-jobs
release-1-profile release-1-safety release-2-phase-b release-2-phase-c release-5-admin release-6-admin
release-7-profiles release-9-ai"

q -c 'SET client_min_messages=warning' -c 'CREATE TABLE IF NOT EXISTS "_schema_migration" (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())'
for n in $BASELINE; do q -c "INSERT INTO \"_schema_migration\"(name) VALUES ('$n.sql') ON CONFLICT DO NOTHING"; done

pending=()
for f in "$APP_DIR"/migrations/*.sql; do
  n=$(basename "$f")
  [[ $n =~ ^[A-Za-z0-9._-]+$ ]] || { echo "bad migration name"; exit 1; }
  [ -n "$(q -c "SELECT 1 FROM \"_schema_migration\" WHERE name='$n'")" ] && continue
  # Additive only: refuse destructive statements (ON DELETE clauses are fine).
  # The one reviewed exception: a guarded removal of a group made by mistake.
  if [ "$n" != release-11-remove-abu-dhabi-group.sql ] && sed 's/--.*//' "$f" | tr '\n' ' ' | grep -qiE '(^|;)[[:space:]]*(DROP|TRUNCATE|DELETE)\b|ALTER[[:space:]][^;]*[[:space:]]DROP\b'; then
    echo "refusing destructive migration: $n"; exit 1
  fi
  pending+=("$f")
done

if [ ${#pending[@]} -eq 0 ]; then echo "no new migrations"; exit 0; fi

dump="$BACKUP_DIR/pre-deploy-$(date +%Y%m%d-%H%M%S).dump"
(umask 077; pg_dump "$URL" -Fc -f "$dump")
echo "backup: $(du -h "$dump" | cut -f1)"
for f in "${pending[@]}"; do
  q --single-transaction -f "$f" -c "INSERT INTO \"_schema_migration\"(name) VALUES ('$(basename "$f")')"
  echo "applied $(basename "$f")"
done
