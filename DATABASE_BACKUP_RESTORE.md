# TrackItOut — Database Backup & Disaster Recovery Guide

## 1. Overview & Strategy

TrackItOut relies on a relational MySQL (8.0+) datastore containing critical personal financial, nutritional, fitness, biometric, and habit tracking records. This document outlines production backup procedures, automation schedules, storage strategies, and point-in-time recovery (PITR) / disaster recovery drills.

---

## 2. Backup Strategy Matrix

| Backup Type | Frequency | Retention Window | Storage Target | Encryption | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Logical Dump (`mysqldump`)** | Daily at 02:00 IST | 30 Days | Encrypted S3 / Cloud Storage | AES-256 (GPG / S3 SSE) | Routine recovery & dev staging clone |
| **Transaction Logs (Binlogs)** | Continuous (Streaming) | 7 Days | Cloud Object Storage / Volume | TLS 1.3 / Server-side SSE | Point-in-time recovery (PITR) to exact minute |
| **Managed DB Snapshots** | Daily automated snapshot | 14–30 Days | Cloud Provider Storage (e.g. Render / AWS RDS) | Provider-level AES-256 | Fast full-instance restore in disaster scenario |
| **Pre-Migration Snapshot** | On-demand before releases | 90 Days | Offsite Cloud Archive | AES-256 | Safety fallback prior to schema alterations |

---

## 3. Automated Daily Backup Script

The following production-ready shell script can be scheduled via Cron or run inside a lightweight Kubernetes/Docker CronJob.

### Script: `scripts/backup_mysql.sh`

```bash
#!/usr/bin/env bash
# ==============================================================================
# TrackItOut — Automated Daily MySQL Backup Script
# ==============================================================================
set -euo pipefail

# Configuration
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/var/backups/trackitout"
BACKUP_FILE="${BACKUP_DIR}/trackitout_backup_${TIMESTAMP}.sql.gz"
ENCRYPTED_FILE="${BACKUP_FILE}.enc"
LOG_FILE="/var/log/trackitout_backup.log"

# Credentials from environment (ensure DB_USER, DB_PASSWORD, DB_NAME, DB_HOST are set)
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-trackitout_backup}"
DB_NAME="${DB_NAME:-trackitout_prod}"
GPG_RECIPIENT="${BACKUP_GPG_RECIPIENT:-admin@trackitout.app}"
S3_BUCKET="${BACKUP_S3_BUCKET:-s3://trackitout-backups-encrypted/daily/}"

mkdir -p "${BACKUP_DIR}"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "${LOG_FILE}"
}

log "Starting TrackItOut MySQL backup for database: ${DB_NAME} on ${DB_HOST}:${DB_PORT}..."

# 1. Execute logical dump with single transaction consistency
# --single-transaction: Non-locking consistent read for InnoDB tables
# --quick: Stream rows one by one to avoid OOM on large datasets
# --routines --triggers: Include stored procedures and triggers
mysqldump \
  --host="${DB_HOST}" \
  --port="${DB_PORT}" \
  --user="${DB_USER}" \
  --password="${DB_PASSWORD}" \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --set-gtid-purged=OFF \
  "${DB_NAME}" | gzip -9 > "${BACKUP_FILE}"

log "Database dump completed: ${BACKUP_FILE} ($(du -h "${BACKUP_FILE}" | cut -f1))"

# 2. Encrypt with GPG (Zero-Knowledge offsite storage)
if command -v gpg >/dev/null 2>&1 && [ -n "${GPG_RECIPIENT}" ]; then
    gpg --batch --yes --encrypt --recipient "${GPG_RECIPIENT}" --output "${ENCRYPTED_FILE}" "${BACKUP_FILE}"
    rm -f "${BACKUP_FILE}"
    UPLOAD_TARGET="${ENCRYPTED_FILE}"
    log "Encrypted backup created: ${ENCRYPTED_FILE}"
else
    UPLOAD_TARGET="${BACKUP_FILE}"
    log "GPG encryption skipped; relying on cloud provider server-side encryption."
fi

# 3. Upload to Cloud Object Storage (AWS S3 / Cloudflare R2 / Google Cloud Storage)
if command -v aws >/dev/null 2>&1 && [ -n "${S3_BUCKET}" ]; then
    aws s3 cp "${UPLOAD_TARGET}" "${S3_BUCKET}" --sse aws:kms
    log "Backup successfully uploaded to ${S3_BUCKET}"
fi

# 4. Cleanup local backups older than 7 days
find "${BACKUP_DIR}" -type f -name "trackitout_backup_*" -mtime +7 -delete
log "Local cleanup finished. Backup routine complete."
```

---

## 4. Disaster Recovery & Restoration Procedures

### Scenario A: Standard Restoration from Logical Dump

If restoring to a freshly provisioned database instance or rolling back from a faulty migration:

1. **Provision target database**:
   ```sql
   CREATE DATABASE IF NOT EXISTS trackitout_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. **Decrypt archive (if GPG encrypted)**:
   ```bash
   gpg --decrypt trackitout_backup_20261123_020000.sql.gz.enc > trackitout_backup_20261123_020000.sql.gz
   ```

3. **Restore schema and data**:
   ```bash
   gunzip < trackitout_backup_20261123_020000.sql.gz | mysql \
     --host="${DB_HOST}" \
     --port="${DB_PORT}" \
     --user="${DB_USER}" \
     --password="${DB_PASSWORD}" \
     trackitout_prod
   ```

4. **Run post-restoration verification**:
   ```bash
   node scratch/test_phase9_production_readiness.js
   ```

---

### Scenario B: Point-In-Time Recovery (PITR) via Binary Logs

To recover up to a specific transaction time (e.g. accidental data deletion at 14:15 IST):

1. **Restore latest consistent daily dump** taken prior to the incident (e.g., 02:00 IST snapshot) as shown in Scenario A.
2. **Identify binlog position/timestamp**:
   ```bash
   mysqlbinlog --read-from-remote-server \
     --host="${DB_HOST}" \
     --user="${DB_USER}" \
     --password="${DB_PASSWORD}" \
     --stop-datetime="2026-11-23 14:14:59" \
     binlog.000123 binlog.000124 | mysql --host="${DB_HOST}" -u "${DB_USER}" -p trackitout_prod
   ```
3. This replays all valid state alterations up to 1 second before the incident occurred.

---

## 5. Disaster Recovery Runbook Checklist

In case of cloud provider regional outage or unrecoverable instance failure:

- [ ] **Step 1 — Incident Declaration**: Notify stakeholders and put frontend into Maintenance Mode (`Vercel Edge Config` or `maintenance.html`).
- [ ] **Step 2 — Provision Destination Database**: Spin up high-availability replica or new managed MySQL instance in backup region (e.g. `ap-south-1` Mumbai -> `ap-southeast-1` Singapore).
- [ ] **Step 3 — Fetch Latest Encrypted Snapshot**: Pull latest dump from secondary replication bucket.
- [ ] **Step 4 — Execute Restore**: Stream decompressed SQL into new database instance.
- [ ] **Step 5 — Run Migrations & Index Verification**: Run `node backend/database/migration_phase9_indexes.js`.
- [ ] **Step 6 — Update Backend Connection Strings**: Update `DB_HOST`, `DB_USER`, `DB_PASSWORD` in Render/Fly.io production environment.
- [ ] **Step 7 — Validate Health**: Trigger `GET /api/health` and verify DB latency `< 10ms`.
- [ ] **Step 8 — Disable Maintenance Mode**: Direct traffic back to active production backend.

---

## 6. Regular Verification & Drill Schedule

- **Automated Verification**: Weekly restore test onto an ephemeral staging container verifying foreign key constraints, table row counts, and health checks.
- **RTO (Recovery Time Objective)**: Target `< 30 minutes` for full logical recovery.
- **RPO (Recovery Point Objective)**: Target `< 1 hour` with continuous binlogs (or max 24 hours with daily dumps alone).
