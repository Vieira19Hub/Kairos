import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/core";

const START_TIME = Date.now();

export async function GET(req: NextRequest) {
  const metricsSecret = process.env.METRICS_SECRET;
  if (metricsSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${metricsSecret}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const db = getDb();
  const uptimeSeconds = Math.floor((Date.now() - START_TIME) / 1000);

  let totalUsers = 0;
  let failedLoginsLastHour = 0;
  let auditEvents24h = 0;
  let authEventsTotal = 0;

  try {
    totalUsers = (db.prepare(`SELECT COUNT(*) as c FROM admin_users WHERE is_active = 1`).get() as { c: number })?.c ?? 0;
  } catch {}
  try {
    failedLoginsLastHour = (db.prepare(`SELECT COUNT(*) as c FROM audit_log WHERE action = 'AUTH_LOGIN_FAILURE' AND timestamp >= datetime('now', '-1 hour')`).get() as { c: number })?.c ?? 0;
  } catch {}
  try {
    auditEvents24h = (db.prepare(`SELECT COUNT(*) as c FROM audit_log WHERE timestamp >= datetime('now', '-24 hours')`).get() as { c: number })?.c ?? 0;
  } catch {}
  try {
    authEventsTotal = (db.prepare(`SELECT COUNT(*) as c FROM audit_log WHERE action LIKE 'AUTH_%'`).get() as { c: number })?.c ?? 0;
  } catch {}

  const version = process.env.npm_package_version ?? "3.5.2";
  const env = process.env.NODE_ENV ?? "production";

  const metrics = [
    `# HELP omniroute_uptime_seconds Server uptime in seconds`,
    `# TYPE omniroute_uptime_seconds gauge`,
    `omniroute_uptime_seconds ${uptimeSeconds}`,
    ``,
    `# HELP omniroute_active_users Total active admin users`,
    `# TYPE omniroute_active_users gauge`,
    `omniroute_active_users ${totalUsers}`,
    ``,
    `# HELP omniroute_failed_logins_hour Failed login attempts in last hour`,
    `# TYPE omniroute_failed_logins_hour counter`,
    `omniroute_failed_logins_hour ${failedLoginsLastHour}`,
    ``,
    `# HELP omniroute_audit_events_24h Audit events in last 24 hours`,
    `# TYPE omniroute_audit_events_24h gauge`,
    `omniroute_audit_events_24h ${auditEvents24h}`,
    ``,
    `# HELP omniroute_auth_events_total Total authentication events`,
    `# TYPE omniroute_auth_events_total counter`,
    `omniroute_auth_events_total ${authEventsTotal}`,
    ``,
    `# HELP omniroute_build_info Build information`,
    `# TYPE omniroute_build_info gauge`,
    `omniroute_build_info{version="${version}",env="${env}"} 1`,
  ].join("\n");

  return new NextResponse(metrics, {
    headers: { "Content-Type": "text/plain; version=0.0.4; charset=utf-8" },
  });
}