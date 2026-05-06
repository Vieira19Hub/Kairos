/**
 * userDataExport.ts
 * Implementa o direito de acesso e portabilidade de dados (GDPR Art. 15 + 20).
 */

import { getDb } from "@/lib/db/core";
import { logAuditEvent } from "@/lib/audit/auditLog";

export interface UserDataExport {
  exportedAt: string;
  userId: string;
  profile: Record<string, unknown>;
  auditHistory: Record<string, unknown>[];
  dataRetentionPolicy: string;
}

export function exportUserData(userId: string, requestedByEmail: string): UserDataExport {
  const db = getDb();

  const user = db.prepare(`
    SELECT id, email, name, role, provider, created_at, last_login_at, is_active
    FROM admin_users WHERE id = ?
  `).get(userId) as Record<string, unknown> | undefined;

  if (!user) throw new Error(`Utilizador ${userId} não encontrado`);

  const auditHistory = db.prepare(`
    SELECT timestamp, action, resource, result, severity
    FROM audit_log
    WHERE actor_id = ?
    ORDER BY timestamp DESC
    LIMIT 1000
  `).all(userId) as Record<string, unknown>[];

  logAuditEvent({
    actorId: userId,
    actorEmail: requestedByEmail,
    action: "USER_DATA_EXPORTED",
    resource: `user:${userId}`,
    result: "SUCCESS",
    severity: "INFO",
    metadata: { requestedBy: requestedByEmail },
  });

  return {
    exportedAt: new Date().toISOString(),
    userId,
    profile: {
      id: user.id,
      email: user.email,
      name: user.name ?? null,
      role: user.role,
      provider: user.provider,
      createdAt: user.created_at,
      lastLoginAt: user.last_login_at,
      isActive: user.is_active,
    },
    auditHistory,
    dataRetentionPolicy:
      "Dados retidos por 90 dias após eliminação de conta. Logs de auditoria retidos por 2 anos por requisitos SOC2.",
  };
}
