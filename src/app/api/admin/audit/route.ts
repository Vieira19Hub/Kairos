import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { queryAuditLog, countAuditLog } from "@/lib/audit/auditLog";
import { getUserById, AdminUser } from "@/lib/db/adminUsers";

const JWT_SECRET = process.env.JWT_SECRET;

async function requireAdmin(): Promise<{ user: AdminUser } | NextResponse> {
  if (!JWT_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    const jwtPayload = payload as Record<string, unknown>;

    if (!jwtPayload.userId || jwtPayload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const user = await getUserById(String(jwtPayload.userId));
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return { user };
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function GET(req: Request) {
  const authResult = await requireAdmin();
  if (authResult instanceof NextResponse) return authResult;

  const { searchParams } = new URL(req.url);

  const query = {
    actorId: searchParams.get("actorId") ?? undefined,
    action: searchParams.get("action") ?? undefined,
    resource: searchParams.get("resource") ?? undefined,
    result: searchParams.get("result") ?? undefined,
    severity: searchParams.get("severity") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    limit: parseInt(searchParams.get("limit") ?? "50"),
    offset: parseInt(searchParams.get("offset") ?? "0"),
  };

  const [entries, total] = [queryAuditLog(query), countAuditLog(query)];

  return NextResponse.json({ entries, total, query });
}
