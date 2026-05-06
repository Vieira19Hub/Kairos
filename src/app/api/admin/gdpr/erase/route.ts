import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { eraseUserData } from "@/lib/gdpr/userDataErasure";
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

export async function POST(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const userId = body.userId as string;
  const confirm = body.confirm as string;

  if (!userId) return NextResponse.json({ error: "userId obrigatório" }, { status: 400 });
  if (confirm !== "ERASE_USER_DATA") {
    return NextResponse.json(
      { error: 'Confirmação obrigatória: enviar confirm: "ERASE_USER_DATA"' },
      { status: 400 }
    );
  }

  const requestedByEmail = await getCurrentUserEmail();

  try {
    eraseUserData(userId, requestedByEmail);
    return NextResponse.json({
      success: true,
      message: `Dados do utilizador ${userId} anonimizados.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erasure failed" },
      { status: 500 }
    );
  }
}
