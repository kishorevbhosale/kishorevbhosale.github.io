# API error codes

## Upload service

### ERR-4031

**Meaning:** Storage backend refused the write; object storage returned `503 Service Unavailable`.

**User impact:** File upload fails with "storage unavailable" for all customers until the bucket IAM policy is fixed.

**Runbook:** Verify S3-compatible endpoint health, check `STORAGE_ROLE` assumption, fail over to secondary region if RTO exceeded.