import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { getUserById } from "@/lib/db/adminUsers";

const SECRET = process.env.JWT_SECRET ? new TextEncoder().encode(process.env.JWT_SECRET) : null;

interface JWTPayload {
  authenticated?: boolean;
  userId?: string;
  email?: string;
  role?: string;
  provider?: string;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    if (!token || !SECRET) {
      return NextResponse.json({ authenticated: false });
    }

    const { payload } = await jwtVerify(token, SECRET);
    const jwtPayload = payload as unknown as JWTPayload;

    if (!jwtPayload.userId) {
      return NextResponse.json({ authenticated: false });
    }

    const user = await getUserById(jwtPayload.userId);
    if (!user || !user.is_active) {
      return NextResponse.json({ authenticated: false });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
        role: user.role,
        provider: user.provider,
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false });
  }
}
