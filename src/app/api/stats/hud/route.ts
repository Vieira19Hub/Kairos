import { NextResponse } from "next/server";
import { getDbInstance } from "@/lib/db/core";

export async function GET() {
  try {
    const db = getDbInstance();

    // 1. Success Rate (Reliability)
    const reliabilityRow = db
      .prepare(
        `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successful
      FROM usage_history
    `
      )
      .get() as { total: number; successful: number };

    const successRate =
      reliabilityRow.total > 0
        ? ((reliabilityRow.successful / reliabilityRow.total) * 100).toFixed(1) + "%"
        : "100%";

    // 2. Savings (Tokens Saved from Cache)
    const savingsRow = db
      .prepare(
        `
      SELECT SUM(tokens_saved) as total_saved FROM semantic_cache
    `
      )
      .get() as { total_saved: number | null };

    const totalSaved = savingsRow.total_saved || 0;
    let savingsStr = "0";
    if (totalSaved >= 1000000) {
      savingsStr = (totalSaved / 1000000).toFixed(1) + "M";
    } else if (totalSaved >= 1000) {
      savingsStr = (totalSaved / 1000).toFixed(1) + "K";
    } else {
      savingsStr = totalSaved.toString();
    }

    // 3. Last Intent / Model
    const lastRequest = db
      .prepare(
        `
      SELECT model, provider, timestamp 
      FROM usage_history 
      ORDER BY timestamp DESC 
      LIMIT 1
    `
      )
      .get() as { model: string; provider: string } | undefined;

    return NextResponse.json({
      savings: savingsStr,
      successRate: successRate,
      currentGateway: lastRequest ? lastRequest.model : "Gemini Flash",
      lastIntent: lastRequest ? lastRequest.provider.toUpperCase() : "IDLE",
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
