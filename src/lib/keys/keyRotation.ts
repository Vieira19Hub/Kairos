/**
 * keyRotation.ts
 * Gestão do ciclo de vida de API keys de providers.
 */

import { getDb } from "@/lib/db/core";
import { logAuditEvent } from "@/lib/audit/auditLog";

export interface KeyStatus {
  keyId: string;
  provider: string;
  expiresAt: string | null;
  rotationDays: number;
  lastRotatedAt: string | null;
  daysUntilExpiry: number | null;
  status: "ok" | "expiring_soon" | "expired" | "no_ttl";
}

const WARNING_DAYS = 14;

export function getKeyStatuses(): KeyStatus[] {
  const db = getDb();
  const now = new Date();

  const rows = db.prepare(`
    SELECT id, provider, expires_at, rotation_days, last_rotated_at
    FROM provider_keys
  `).all() as Array<{
    id?: string;
    provider?: string;
    expires_at?: string | null;
    rotation_days?: number | null;
    last_rotated_at?: string | null;
  }>;

  return rows.map((row) => {
    const id = String(row.id ?? "");
    const provider = String(row.provider ?? "");
    const expiresAt = row.expires_at ?? null;

    if (!expiresAt) {
      return {
        keyId: id,
        provider,
        expiresAt: null,
        rotationDays: row.rotation_days ?? 90,
        lastRotatedAt: row.last_rotated_at ?? null,
        daysUntilExpiry: null,
        status: "no_ttl" as const,
      };
    }

    const expiresAtDate = new Date(expiresAt);
    const daysUntilExpiry = Math.floor(
      (expiresAtDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    let status: KeyStatus["status"] = "ok";
    if (daysUntilExpiry < 0) status = "expired";
    else if (daysUntilExpiry <= WARNING_DAYS) status = "expiring_soon";

    return {
      keyId: id,
      provider,
      expiresAt,
      rotationDays: row.rotation_days ?? 90,
      lastRotatedAt: row.last_rotated_at ?? null,
      daysUntilExpiry,
      status,
    };
  });
}

export function setKeyTtl(keyId: string, rotationDays: number): void {
  const db = getDb();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + rotationDays);
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE provider_keys
    SET expires_at = ?, rotation_days = ?, last_rotated_at = ?
    WHERE id = ?
  `).run(expiresAt.toISOString(), rotationDays, now, keyId);

  logAuditEvent({
    action: "KEY_ROTATED",
    resource: `key:${keyId}`,
    result: "SUCCESS",
    metadata: { rotationDays, expiresAt: expiresAt.toISOString() },
  });
}

export function markExpiredKeys(): string[] {
  const statuses = getKeyStatuses();
  const expired = statuses.filter((s) => s.status === "expired");

  for (const key of expired) {
    logAuditEvent({
      action: "KEY_EXPIRED",
      resource: `provider:${key.provider}`,
      result: "WARNING",
      metadata: { keyId: key.keyId, expiredAt: key.expiresAt },
      severity: "WARNING",
    });
  }

  return expired.map((k) => k.provider);
}

export function runStartupChecks(): void {
  logAuditEvent({
    action: "SYSTEM_STARTUP",
    resource: "system",
    result: "SUCCESS",
  });

  const expired = markExpiredKeys();
  if (expired.length > 0) {
    console.warn(`[Startup] ${expired.length} key(s) expirada(s): ${expired.join(", ")}`);
  }

  const expiringSoon = getKeyStatuses().filter((s) => s.status === "expiring_soon");
  if (expiringSoon.length > 0) {
    console.warn(`[Startup] ${expiringSoon.length} key(s) a expirar em breve`);
  }
}
