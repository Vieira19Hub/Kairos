import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { getKeyStatuses, setKeyTtl } from "@/lib/keys/keyRotation";
import { getUserById } from "@/lib/db/adminUsers";

const JWT_SECRET = process.env.JWT_SECRET;

async function requireAdmin(): Promise<NextResponse | null> {
  if (!JWT_SECRET) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    const jwtPayload = payload as Record<string, unknown>;
    if (!jwtPayload.userId || jwtPayload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;
  return NextResponse.json({ keys: getKeyStatuses() });
}

export async function POST(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const keyId = body.keyId as string;
  const rotationDays = body.rotationDays as number;

  if (!keyId || typeof rotationDays !== "number" || rotationDays <= 0) {
    return NextResponse.json(
      { error: "keyId e rotationDays (número positivo) obrigatórios" },
      { status: 400 }
    );
  }

  try {
    setKeyTtl(keyId, rotationDays);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to set TTL" },
      { status: 500 }
    );
  }
}
