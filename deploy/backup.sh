#!/usr/bin/env bash
# Daily backup of the database and the uploaded images. Keeps the last KEEP_DAYS days.
# Cron (crontab -e):  30 3 * * * /home/ubuntu/website-asimbv/deploy/backup.sh >> /home/ubuntu/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")/.."
DEST="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP=$(date +%Y%m%d-%H%M%S)
compose() { docker compose -f docker-compose.prod.yml "$@"; }

mkdir -p "$DEST"
chmod 700 "$DEST"

# Database (custom format: restore with pg_restore)
compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$DEST/asimbv-db-$STAMP.dump"

# Images uploaded from the admin dashboard
compose exec -T backend tar -C /app/uploads -czf - . > "$DEST/asimbv-uploads-$STAMP.tar.gz"

find "$DEST" -name 'asimbv-*' -type f -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup ok: $DEST/asimbv-*-$STAMP"
