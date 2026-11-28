# ChatMee Backup & Disaster Recovery Guide

## 1. MongoDB Database Backup & Restore

### Create Backup
```bash
# Dump the chatmee database to archive
docker exec -t chatmee-mongodb mongodump --db chatmee --archive=/data/db/chatmee_backup.archive
# Copy archive out of container
docker cp chatmee-mongodb:/data/db/chatmee_backup.archive ./backups/chatmee_$(date +%Y%m%d).archive
```

### Restore Backup
```bash
# Copy archive into container
docker cp ./backups/chatmee_backup.archive chatmee-mongodb:/data/db/
# Restore archive with drop flag
docker exec -t chatmee-mongodb mongorestore --db chatmee --drop --archive=/data/db/chatmee_backup.archive
```

## 2. Attachment Storage Backup
- **S3 (Cloud)**: Enable S3 bucket versioning and lifecycle rules with AWS Backup or Cross-Region Replication (CRR).
- **Local Fallback**: The `./uploads` directory contains attachments. Back up via standard tar/zip:
  ```bash
  tar -czvf backups/uploads_$(date +%Y%m%d).tar.gz uploads/
  ```

## 3. Rollback Procedures
- **Container Rollback**: Re-tag and deploy previous image version in `docker-compose.yml` or Kubernetes deployment manifest:
  ```bash
  kubectl rollout undo deployment/chatmee-backend -n chatmee
  ```
