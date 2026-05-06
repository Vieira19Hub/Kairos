/**
 * userDataErasure.ts
 * Implementa o direito ao esquecimento (GDPR Art. 17).
 */

import { getDb } from "@/lib/db/core";
import { logAuditEvent } from "@/lib/audit/auditLog";

export function eraseUserData(userId: string, requestedByEmail: string): void {
  const db = getDb();

  const user = db
    .prepare(`SELECT email FROM admin_users WHERE id = ?`)
    .get(userId) as Record<string, unknown> | undefined;

  if (!user) throw new Error(`Utilizador ${userId} não encontrado`);

  const originalEmail = String(user.email ?? "");

  db.prepare(`
    UPDATE admin_users SET
      email = 'deleted_' || id || '@anonymized.invalid',
      name = 'Utilizador Eliminado',
      provider_id = NULL,
      is_active = 0,
      deleted_at = ?
    WHERE id = ?
  `).run(Date.now(), userId);

  db.prepare(`
    UPDATE audit_log SET
      actor_email = '[eliminado]'
    WHERE actor_id = ?
  `).run(userId);

  logAuditEvent({
    actorId: "system",
    actorEmail: requestedByEmail,
    action: "USER_DATA_DELETED",
    resource: `user:${userId}`,
    result: "SUCCESS",
    severity: "WARNING",
    metadata: {
      originalEmail,
      requestedBy: requestedByEmail,
      gdprArticle: "Art. 17 — Right to Erasure",
    },
  });
}
