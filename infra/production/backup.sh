#!/bin/bash
# Nightly logical backup to S3 (on top of Lightsail's daily disk snapshots).
# Cron on the server (installed by README step "Backups"):
#   30 2 * * * /opt/rosseti/backup.sh >> /opt/rosseti/backup.log 2>&1
set -euo pipefail
cd /opt/rosseti
export COMPOSE_ENV_FILES=.env,.deployed
dotenv() { grep "^$1=" .env | cut -d= -f2-; }

key="postgres/rosseti-$(date -u +%Y-%m-%dT%H%M%SZ).dump"
docker compose exec -T postgres pg_dump -U rosseti -d rosseti --format=custom \
  | docker run --rm -i \
      -e AWS_ACCESS_KEY_ID="$(dotenv BACKUP_AWS_ACCESS_KEY_ID)" \
      -e AWS_SECRET_ACCESS_KEY="$(dotenv BACKUP_AWS_SECRET_ACCESS_KEY)" \
      -e AWS_REGION="$(dotenv AWS_REGION)" \
      amazon/aws-cli:2.27.0 s3 cp - "s3://$(dotenv BACKUP_BUCKET)/$key"
echo "$(date -u +%FT%TZ) backup ok: $key"
