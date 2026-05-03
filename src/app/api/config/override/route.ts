import { NextResponse } from "next/server";
import { updateOmniConfig, getOmniConfig } from "@/../open-sse/services/configService";

export async function GET() {
  const config = getOmniConfig();
  return NextResponse.json(config);
}

export async function POST(request: Request) {
  try {
    const { provider } = await request.json();
    const config = updateOmniConfig({ routingOverride: provider });
    return NextResponse.json({ success: true, config });
  } catch (e) {
    return NextResponse.json({ success: false, error: "Invalid payload" }, { status: 400 });
  }
}
