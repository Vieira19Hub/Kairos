import { NextResponse } from "next/server";
import { executeRemediation } from "@/../open-sse/services/healthService";

export async function POST(request: Request) {
  try {
    const { provider } = await request.json();
    const command = await executeRemediation(provider);

    if (command) {
      return NextResponse.json({ command });
    }
    return NextResponse.json({ error: "No remediation available" }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
