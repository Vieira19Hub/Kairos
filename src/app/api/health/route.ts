import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/core";
import { getKeyStatuses } from "@/lib/keys/keyRotation";

const START_TIME = Date.now();

export async function GET(req: NextRequest) {
  const checks: Record<string, { status: "ok" | "degraded" | "error"; detail?: string }> = {};

  try {
    const db = getDb();
    db.prepare("SELECT 1").get();
    checks.database = { status: "ok" };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    checks.database = { status: "error", detail: msg };
  }

  try {
    const keyStatuses = getKeyStatuses();
    const expired = keyStatuses.filter((k) => k.status === "expired");
    const expiringSoon = keyStatuses.filter((k) => k.status === "expiring_soon");

    checks.apiKeys = {
      status: expired.length > 0 ? "error" : expiringSoon.length > 0 ? "degraded" : "ok",
      detail: expired.length > 0
        ? `${expired.length} key(s) expirada(s): ${expired.map((k) => k.provider).join(", ")}`
        : expiringSoon.length > 0
        ? `${expiringSoon.length} key(s) a expirar em breve`
        : `${keyStatuses.length} keys activas`,
    };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    checks.apiKeys = { status: "degraded", detail: msg };
  }

  const hasError = Object.values(checks).some((c) => c.status === "error");
  const hasDegraded = Object.values(checks).some((c) => c.status === "degraded");
  const globalStatus = hasError ? "error" : hasDegraded ? "degraded" : "ok";
  const uptimeSeconds = Math.floor((Date.now() - START_TIME) / 1000);

  return NextResponse.json(
    {
      status: globalStatus,
      version: process.env.npm_package_version ?? "3.5.2",
      uptime: uptimeSeconds,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      checks,
    },
    { status: hasError ? 503 : 200 }
  );
}