import test from "node:test";
import assert from "node:assert/strict";

const {
  findOrCreateUser,
  getUserByEmail,
  getUserById,
  listAdminUsers,
  updateUserRole,
  deactivateUser,
  createPasswordUser,
} = await import("../../src/lib/db/adminUsers.ts");

const { getDbInstance, resetDbInstance } = await import("../../src/lib/db/core.ts");

test.beforeEach(() => {
  resetDbInstance();
  const db = getDbInstance();
  db.exec("DELETE FROM admin_users");
});

test.describe("adminUsers", () => {
  test("findOrCreateUser: first user gets admin role", async () => {
    const user = await findOrCreateUser({
      email: "admin@example.com",
      name: "Admin User",
      provider: "google",
      provider_id: "google-123",
    });

    assert.equal(user.email, "admin@example.com");
    assert.equal(user.name, "Admin User");
    assert.equal(user.provider, "google");
    assert.equal(user.role, "admin");
    assert.equal(user.is_active, true);
  });

  test("findOrCreateUser: subsequent users get viewer role", async () => {
    await findOrCreateUser({
      email: "admin@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    const secondUser = await findOrCreateUser({
      email: "viewer@example.com",
      provider: "github",
      provider_id: "github-456",
    });

    assert.equal(secondUser.role, "viewer");
  });

  test("findOrCreateUser: finds existing user by provider + provider_id", async () => {
    await findOrCreateUser({
      email: "user@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    const found = await findOrCreateUser({
      email: "user@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    assert.equal(found.email, "user@example.com");
    assert.ok(found.last_login_at);
  });

  test("findOrCreateUser: links OAuth to existing password user by email", async () => {
    await createPasswordUser({ email: "user@example.com", name: "Password User" });

    const linked = await findOrCreateUser({
      email: "user@example.com",
      name: "Google User",
      provider: "google",
      provider_id: "google-123",
    });

    assert.equal(linked.email, "user@example.com");
    assert.equal(linked.provider, "google");
    assert.equal(linked.provider_id, "google-123");
  });

  test("getUserByEmail: returns user by email", async () => {
    await findOrCreateUser({
      email: "test@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    const user = await getUserByEmail("test@example.com");
    assert.equal(user?.email, "test@example.com");
  });

  test("getUserByEmail: returns null for non-existent email", async () => {
    const user = await getUserByEmail("nonexistent@example.com");
    assert.equal(user, null);
  });

  test("getUserById: returns user by id", async () => {
    const created = await findOrCreateUser({
      email: "idtest@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    const user = await getUserById(created.id);
    assert.equal(user?.id, created.id);
  });

  test("getUserById: returns null for non-existent id", async () => {
    const user = await getUserById("non-existent-id");
    assert.equal(user, null);
  });

  test("listAdminUsers: lists all users", async () => {
    await findOrCreateUser({
      email: "user1@example.com",
      provider: "google",
      provider_id: "google-1",
    });
    await findOrCreateUser({
      email: "user2@example.com",
      provider: "github",
      provider_id: "github-2",
    });

    const users = await listAdminUsers();
    assert.equal(users.length, 2);
  });

  test("listAdminUsers: returns empty array when no users", async () => {
    const users = await listAdminUsers();
    assert.deepEqual(users, []);
  });

  test("updateUserRole: updates user role", async () => {
    const user = await findOrCreateUser({
      email: "role-test@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    await updateUserRole(user.id, "editor");

    const updated = await getUserById(user.id);
    assert.equal(updated?.role, "editor");
  });

  test("updateUserRole: throws for invalid role", async () => {
    const user = await findOrCreateUser({
      email: "role-invalid@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    await assert.rejects(updateUserRole(user.id, "invalid"), { message: "Invalid role" });
  });

  test("deactivateUser: deactivates user", async () => {
    const user = await findOrCreateUser({
      email: "deactivate@example.com",
      provider: "google",
      provider_id: "google-123",
    });

    await deactivateUser(user.id);

    const deactivated = await getUserById(user.id);
    assert.equal(deactivated?.is_active, false);
  });

  test("createPasswordUser: creates password user", async () => {
    const user = await createPasswordUser({
      email: "password@example.com",
      name: "Password User",
    });

    assert.equal(user.email, "password@example.com");
    assert.equal(user.name, "Password User");
    assert.equal(user.provider, "password");
    assert.equal(user.is_active, true);
  });

  test("createPasswordUser: throws if user already exists", async () => {
    await createPasswordUser({
      email: "exists@example.com",
    });

    await assert.rejects(
      createPasswordUser({
        email: "exists@example.com",
      }),
      { message: "User already exists" }
    );
  });

  test("createPasswordUser: first password user gets admin role", async () => {
    const user = await createPasswordUser({
      email: "first@example.com",
    });

    assert.equal(user.role, "admin");
  });
});
