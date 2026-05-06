/**
 * auditLog.ts
 * Registo imutável de operações sensíveis para conformidade SOC2/GDPR.
 */

import { getDb } from "@/lib/db/core";

export type AuditAction =
  | "AUTH_LOGIN_SUCCESS"
  | "AUTH_LOGIN_FAILURE"
  | "AUTH_LOGOUT"
  | "AUTH_TOKEN_REFRESH"
  | "AUTH_OAUTH_SUCCESS"
  | "AUTH_OAUTH_FAILURE"
  | "USER_CREATED"
  | "USER_UPDATED"
  | "USER_DELETED"
  | "USER_ROLE_CHANGED"
  | "USER_DEACTIVATED"
  | "USER_DATA_EXPORTED"
  | "USER_DATA_DELETED"
  | "KEY_CREATED"
  | "KEY_ROTATED"
  | "KEY_DELETED"
  | "KEY_EXPIRED"
  | "KEY_ACCESSED"
  | "PROVIDER_ENABLED"
  | "PROVIDER_DISABLED"
  | "SECRET_READ"
  | "SECRET_WRITTEN"
  | "SECRET_DELETED"
  | "MASTER_KEY_ROTATED"
  | "SECRETS_MIGRATED"
  | "UNAUTHORIZED_ACCESS"
  | "RATE_LIMIT_EXCEEDED"
  | "SYSTEM_STARTUP"
  | "SYSTEM_SHUTDOWN"
  | "CONFIG_CHANGED"
  | "COMPLIANCE_REPORT_GENERATED";

export type AuditResult = "SUCCESS" | "FAILURE" | "WARNING";
export type AuditSeverity = "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";

export interface AuditEntry {
  actorId?: string;
  actorEmail?: string;
  action: AuditAction;
  resource: string;
  result: AuditResult;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  severity?: AuditSeverity;
}

const ACTION_SEVERITY: Partial<Record<AuditAction, AuditSeverity>> = {
  AUTH_LOGIN_FAILURE: "WARNING",
  UNAUTHORIZED_ACCESS: "CRITICAL",
  RATE_LIMIT_EXCEEDED: "WARNING",
  MASTER_KEY_ROTATED: "CRITICAL",
  USER_DELETED: "WARNING",
  USER_DATA_DELETED: "WARNING",
  KEY_DELETED: "WARNING",
  SECRET_DELETED: "WARNING",
  SYSTEM_STARTUP: "INFO",
  SYSTEM_SHUTDOWN: "INFO",
};

export function logAuditEvent(entry: AuditEntry): void {
  try {
    const db = getDb();
    const severity = entry.severity ?? ACTION_SEVERITY[entry.action] ?? "INFO";

    db.prepare(`
      INSERT INTO audit_log
        (actor_id, actor_email, action, resource, result, metadata, ip_address, user_agent, severity)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      entry.actorId ?? "system",
      entry.actorEmail ?? null,
      entry.action,
      entry.resource,
      entry.result,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
      entry.ipAddress ?? null,
      entry.userAgent ?? null,
      severity,
    );
  } catch (err) {
    console.error("[AuditLog] Falha ao registar evento:", err);
  }
}

export interface AuditQuery {
  actorId?: string;
  action?: AuditAction;
  resource?: string;
  result?: AuditResult;
  severity?: AuditSeverity;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface AuditLogRow {
  id: number;
  timestamp: string;
  actorId: string;
  actorEmail: string | null;
  action: string;
  resource: string;
  result: AuditResult;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  severity: AuditSeverity;
}

export function queryAuditLog(query: AuditQuery = {}): AuditLogRow[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.actorId) { conditions.push("actor_id = ?"); params.push(query.actorId); }
  if (query.action) { conditions.push("action = ?"); params.push(query.action); }
  if (query.resource) { conditions.push("resource LIKE ?"); params.push(`%${query.resource}%`); }
  if (query.result) { conditions.push("result = ?"); params.push(query.result); }
  if (query.severity) { conditions.push("severity = ?"); params.push(query.severity); }
  if (query.from) { conditions.push("timestamp >= ?"); params.push(query.from); }
  if (query.to) { conditions.push("timestamp <= ?"); params.push(query.to); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = query.limit ?? 100;
  const offset = query.offset ?? 0;

  const rows = db.prepare(`
    SELECT * FROM audit_log
    ${where}
    ORDER BY timestamp DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    timestamp: String(r.timestamp),
    actorId: String(r.actor_id),
    actorEmail: r.actor_email as string | null,
    action: String(r.action),
    resource: String(r.resource),
    result: r.result as AuditResult,
    metadata: r.metadata ? (JSON.parse(r.metadata as string) as Record<string, unknown>) : null,
    ipAddress: r.ip_address as string | null,
    userAgent: r.user_agent as string | null,
    severity: r.severity as AuditSeverity,
  }));
}

export function countAuditLog(query: AuditQuery = {}): number {
  const db = getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.actorId) { conditions.push("actor_id = ?"); params.push(query.actorId); }
  if (query.action) { conditions.push("action = ?"); params.push(query.action); }
  if (query.severity) { conditions.push("severity = ?"); params.push(query.severity); }
  if (query.from) { conditions.push("timestamp >= ?"); params.push(query.from); }
  if (query.to) { conditions.push("timestamp <= ?"); params.push(query.to); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const row = db.prepare(`SELECT COUNT(*) as count FROM audit_log ${where}`).get(...params) as Record<string, unknown>;
  return Number(row.count);
}
