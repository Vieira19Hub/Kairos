-- Migration 018: Phase C - Audit Compliance + GDPR
-- Creates audit_log table and adds deleted_at to admin_users

-- Add deleted_at column to admin_users if not exists
-- Note: SQLite does not have DROP COLUMN support, so we only add

-- Ensure audit_log table exists (idempotent)
CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL DEFAULT (datetime('now')),
    actor_id TEXT NOT NULL,
    actor_email TEXT,
    action TEXT NOT NULL,
    resource TEXT NOT NULL,
    result TEXT NOT NULL CHECK(result IN ('SUCCESS','FAILURE','WARNING')),
    metadata TEXT,
    ip_address TEXT,
    user_agent TEXT,
    severity TEXT NOT NULL DEFAULT 'INFO'
                 CHECK(severity IN ('DEBUG','INFO','WARNING','ERROR','CRITICAL'))
);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_log(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_log(resource);
CREATE INDEX IF NOT EXISTS idx_audit_severity ON audit_log(severity);
