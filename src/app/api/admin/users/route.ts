import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import {
  listAdminUsers,
  getUserById,
  updateUserRole,
  deactivateUser,
  reactivateUser,
  AdminUser,
} from "@/lib/db/adminUsers";
import { logAuditEvent } from "@/lib/audit/auditLog";

const JWT_SECRET = process.env.JWT_SECRET;

interface JWTPayload {
  userId?: string;
  role?: string;
  email?: string;
}

async function getCurrentUser(request: Request): Promise<AdminUser | null> {
  if (!JWT_SECRET) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return null;

  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    const jwtPayload = payload as unknown as JWTPayload;

    if (!jwtPayload.userId) return null;
    return await getUserById(jwtPayload.userId);
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser(request);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const users = await listAdminUsers();
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        avatar_url: u.avatar_url,
        provider: u.provider,
        role: u.role,
        created_at: u.created_at,
        last_login_at: u.last_login_at,
        is_active: u.is_active,
      })),
    });
  } catch (error) {
    console.error("[ADMIN_USERS] Failed to list users:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser(request);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { userId, action, role } = body;

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const targetUser = await getUserById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Prevent self-deactivation
    if (targetUser.id === user.id && action === "deactivate") {
      return NextResponse.json({ error: "Cannot deactivate yourself" }, { status: 400 });
    }

    // Prevent self-role change
    if (targetUser.id === user.id && role) {
      return NextResponse.json({ error: "Cannot change your own role" }, { status: 400 });
    }

    if (action === "deactivate") {
      await deactivateUser(userId);
      logAuditEvent({
        actorId: user.id,
        actorEmail: user.email,
        action: "USER_DEACTIVATED",
        resource: `user:${userId}`,
        result: "SUCCESS",
        severity: "WARNING",
      });
      return NextResponse.json({ success: true });
    }

    if (action === "reactivate") {
      await reactivateUser(userId);
      logAuditEvent({
        actorId: user.id,
        actorEmail: user.email,
        action: "USER_UPDATED",
        resource: `user:${userId}`,
        result: "SUCCESS",
        metadata: { action: "reactivate" },
      });
      return NextResponse.json({ success: true });
    }

    if (role) {
      if (!["admin", "editor", "viewer"].includes(role)) {
        return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      }
      await updateUserRole(userId, role);
      logAuditEvent({
        actorId: user.id,
        actorEmail: user.email,
        action: "USER_ROLE_CHANGED",
        resource: `user:${userId}`,
        result: "SUCCESS",
        metadata: { newRole: role },
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[ADMIN_USERS] Failed to update user:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
