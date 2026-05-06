import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { getSecretsManager } from "@/lib/secrets";
import { getUserById } from "@/lib/db/adminUsers";

const JWT_SECRET = process.env.JWT_SECRET;

interface JWTPayload {
  userId?: string;
  role?: string;
  email?: string;
}

async function getCurrentUser(): Promise<{ userId: string; role: string } | null> {
  if (!JWT_SECRET) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return null;

  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    const jwtPayload = payload as unknown as JWTPayload;

    if (!jwtPayload.userId || !jwtPayload.role) return null;
    return { userId: jwtPayload.userId, role: jwtPayload.role };
  } catch {
    return null;
  }
}

export async function GET() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (currentUser.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const user = await getUserById(currentUser.userId);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const manager = getSecretsManager();
    const status = await manager.getStatus();

    return NextResponse.json({
      success: true,
      data: status,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Failed to get secrets status",
      },
      { status: 500 }
    );
  }
}
