/**
 * db/adminUsers.ts — Admin users management for OAuth centralization
 */

import { getDbInstance } from "./core";

export interface AdminUser {
  id: string;
  email: string;
  name?: string;
  avatar_url?: string;
  provider: "password" | "google" | "github";
  provider_id?: string;
  role: "admin" | "editor" | "viewer";
  created_at: number;
  last_login_at?: number;
  is_active: boolean;
}

function rowToAdminUser(row: unknown): AdminUser | null {
  if (!row) return null;
  const r = row as Record<string, unknown>;
  return {
    id: String(r.id || ""),
    email: String(r.email || ""),
    name: r.name ? String(r.name) : undefined,
    avatar_url: r.avatar_url ? String(r.avatar_url) : undefined,
    provider: String(r.provider || "password") as AdminUser["provider"],
    provider_id: r.provider_id ? String(r.provider_id) : undefined,
    role: (String(r.role || "viewer") || "viewer") as AdminUser["role"],
    created_at: Number(r.created_at) || Date.now(),
    last_login_at: r.last_login_at ? Number(r.last_login_at) : undefined,
    is_active: r.is_active === 1 || r.is_active === true,
  };
}

function generateId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function findOrCreateUser(params: {
  email: string;
  name?: string;
  avatar_url?: string;
  provider: "google" | "github";
  provider_id: string;
}): Promise<AdminUser> {
  const db = getDbInstance();

  // Step 1: Find by provider + provider_id
  const existingByProvider = db
    .prepare("SELECT * FROM admin_users WHERE provider = ? AND provider_id = ?")
    .get(params.provider, params.provider_id);
  if (existingByProvider) {
    const user = rowToAdminUser(existingByProvider);
    if (user) {
      await updateLastLogin(user.id);
      return { ...user, last_login_at: Date.now() };
    }
  }

  // Step 2: Find by email
  const existingByEmail = db.prepare("SELECT * FROM admin_users WHERE email = ?").get(params.email);
  if (existingByEmail) {
    const user = rowToAdminUser(existingByEmail);
    if (user) {
      // Link the OAuth provider to existing user
      db.prepare(
        `UPDATE admin_users SET provider = ?, provider_id = ?, name = COALESCE(?, name), avatar_url = COALESCE(?, avatar_url) WHERE id = ?`
      ).run(
        params.provider,
        params.provider_id,
        params.name || null,
        params.avatar_url || null,
        user.id
      );
      await updateLastLogin(user.id);
      return {
        ...user,
        provider: params.provider,
        provider_id: params.provider_id,
        last_login_at: Date.now(),
      };
    }
  }

  // Step 3: Check if this is the first user (gets admin role)
  const countResult = db.prepare("SELECT COUNT(*) as count FROM admin_users").get() as {
    count: number;
  };
  const isFirstUser = countResult.count === 0;
  const role: AdminUser["role"] = isFirstUser ? "admin" : "viewer";

  // Step 4: Create new user
  const id = generateId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO admin_users (id, email, name, avatar_url, provider, provider_id, role, created_at, last_login_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    id,
    params.email,
    params.name || null,
    params.avatar_url || null,
    params.provider,
    params.provider_id,
    role,
    now,
    now
  );

  const newUser: AdminUser = {
    id,
    email: params.email,
    name: params.name,
    avatar_url: params.avatar_url,
    provider: params.provider,
    provider_id: params.provider_id,
    role,
    created_at: now,
    last_login_at: now,
    is_active: true,
  };

  // If first user and ADMIN_SEED_EMAIL is set, check if it matches
  if (isFirstUser && process.env.ADMIN_SEED_EMAIL) {
    if (params.email.toLowerCase() === process.env.ADMIN_SEED_EMAIL.toLowerCase()) {
      db.prepare("UPDATE admin_users SET role = 'admin' WHERE id = ?").run(id);
      newUser.role = "admin";
    }
  }

  return newUser;
}

export async function getUserByEmail(email: string): Promise<AdminUser | null> {
  const db = getDbInstance();
  const row = db.prepare("SELECT * FROM admin_users WHERE email = ?").get(email);
  return rowToAdminUser(row);
}

export async function getUserById(id: string): Promise<AdminUser | null> {
  const db = getDbInstance();
  const row = db.prepare("SELECT * FROM admin_users WHERE id = ?").get(id);
  return rowToAdminUser(row);
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const db = getDbInstance();
  const rows = db.prepare("SELECT * FROM admin_users ORDER BY created_at DESC").all();
  return rows.map(rowToAdminUser).filter((u): u is AdminUser => u !== null);
}

export async function updateUserRole(id: string, role: AdminUser["role"]): Promise<void> {
  const db = getDbInstance();
  if (!["admin", "editor", "viewer"].includes(role)) {
    throw new Error("Invalid role");
  }
  db.prepare("UPDATE admin_users SET role = ? WHERE id = ?").run(role, id);
}

export async function deactivateUser(id: string): Promise<void> {
  const db = getDbInstance();
  db.prepare("UPDATE admin_users SET is_active = 0 WHERE id = ?").run(id);
}

export async function reactivateUser(id: string): Promise<void> {
  const db = getDbInstance();
  db.prepare("UPDATE admin_users SET is_active = 1 WHERE id = ?").run(id);
}

export async function updateLastLogin(id: string): Promise<void> {
  const db = getDbInstance();
  db.prepare("UPDATE admin_users SET last_login_at = ? WHERE id = ?").run(Date.now(), id);
}

export async function createPasswordUser(params: {
  email: string;
  name?: string;
}): Promise<AdminUser> {
  const db = getDbInstance();

  const existing = await getUserByEmail(params.email);
  if (existing) {
    throw new Error("User already exists");
  }

  const countResult = db.prepare("SELECT COUNT(*) as count FROM admin_users").get() as {
    count: number;
  };
  const isFirstUser = countResult.count === 0;
  const role: AdminUser["role"] = isFirstUser ? "admin" : "viewer";

  const id = generateId();
  const now = Date.now();

  db.prepare(
    `INSERT INTO admin_users (id, email, name, provider, role, created_at, last_login_at, is_active)
     VALUES (?, ?, ?, 'password', ?, ?, ?, 1)`
  ).run(id, params.email, params.name || null, role, now, now);

  return {
    id,
    email: params.email,
    name: params.name,
    provider: "password",
    role,
    created_at: now,
    last_login_at: now,
    is_active: true,
  };
}
