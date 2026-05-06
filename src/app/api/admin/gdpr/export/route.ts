import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { exportUserData } from "@/lib/gdpr/userDataExport";
import { getUserById } from "@/lib/db/adminUsers";

const JWT_SECRET = process.env.JWT_SECRET;

async function getCurrentUserEmail(): Promise<string> {
  if (!JWT_SECRET) return "admin";

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return "admin";

  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    const jwtPayload = payload as Record<string, unknown>;
    if (!jwtPayload.userId) return "admin";
    const user = await getUserById(String(jwtPayload.userId));
    return user?.email ?? "admin";
  } catch {
    return "admin";
  }
}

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

export async function GET(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const userId = new URL(req.url).searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId obrigatório" }, { status: 400 });

  const requestedByEmail = await getCurrentUserEmail();

  try {
    const data = exportUserData(userId, requestedByEmail);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="user-data-${userId}-${Date.now()}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
