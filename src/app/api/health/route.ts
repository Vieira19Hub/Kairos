import { NextResponse } from "next/server";
import { checkProvidersHealth } from "@/../open-sse/services/healthService";

export async function GET() {
  const health = await checkProvidersHealth();
  return NextResponse.json(health);
}
