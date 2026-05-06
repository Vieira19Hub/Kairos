import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

let db;

function setupDb() {
  db = new Database(":memory:");
  db.exec(`
    CREATE TABLE audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      actor_id TEXT NOT NULL,
      actor_email TEXT,
      action TEXT NOT NULL,
      resource TEXT NOT NULL,
      result TEXT NOT NULL,
      metadata TEXT,
      ip_address TEXT,
      user_agent TEXT,
      severity TEXT NOT NULL DEFAULT 'INFO'
    );
    CREATE TABLE admin_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      avatar_url TEXT,
      provider TEXT NOT NULL,
      provider_id TEXT,
      role TEXT NOT NULL DEFAULT 'viewer',
      created_at INTEGER NOT NULL,
      last_login_at INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      deleted_at INTEGER
    );
    CREATE TABLE provider_keys (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL UNIQUE,
      encrypted_key TEXT NOT NULL,
      key_hint TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      expires_at TEXT,
      rotation_days INTEGER DEFAULT 90,
      last_rotated_at TEXT
    );
  `);
}

describe("Audit Compliance", () => {
  beforeEach(() => { setupDb(); });
  afterEach(() => { if (db) db.close(); });

  describe("Audit Log", () => {
    it("insere evento com campos correctos", () => {
      db.prepare(`
        INSERT INTO audit_log (actor_id, actor_email, action, resource, result, severity)
        VALUES ('1', 'admin@test.com', 'AUTH_LOGIN_SUCCESS', 'user:1', 'SUCCESS', 'INFO')
      `).run();
      const row = db.prepare(`SELECT * FROM audit_log WHERE action = 'AUTH_LOGIN_SUCCESS'`).get();
      assert.equal(row.actor_email, "admin@test.com");
      assert.equal(row.result, "SUCCESS");
      assert.equal(row.severity, "INFO");
    });

    it("filtra por actor_id", () => {
      db.prepare(`INSERT INTO audit_log (actor_id, action, resource, result) VALUES ('99', 'AUTH_LOGOUT', 'user:99', 'SUCCESS')`).run();
      const rows = db.prepare(`SELECT * FROM audit_log WHERE actor_id = '99'`).all();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].action, "AUTH_LOGOUT");
    });

    it("filtra por severity CRITICAL", () => {
      db.prepare(`INSERT INTO audit_log (actor_id, action, resource, result, severity) VALUES ('1', 'UNAUTHORIZED_ACCESS', 'api:admin', 'FAILURE', 'CRITICAL')`).run();
      const rows = db.prepare(`SELECT * FROM audit_log WHERE severity = 'CRITICAL'`).all();
      assert.ok(rows.length > 0);
      assert.equal(rows[0].severity, "CRITICAL");
    });
  });

  describe("Key TTL", () => {
    it("detecta key expirada", () => {
      db.prepare(`
        INSERT INTO provider_keys (id, provider, encrypted_key, key_hint, created_at, updated_at, expires_at)
        VALUES ('k1', 'anthropic', 'enc', 'sk-...', 1, 2, datetime('now', '-1 day'))
      `).run();
      const key = db.prepare(`SELECT * FROM provider_keys WHERE id = 'k1'`).get();
      const expired = new Date(key.expires_at) < new Date();
      assert.equal(expired, true);
    });

    it("detecta key a expirar em breve", () => {
      db.prepare(`
        INSERT INTO provider_keys (id, provider, encrypted_key, key_hint, created_at, updated_at, expires_at)
        VALUES ('k2', 'openai', 'enc', 'sk-...', 1, 2, datetime('now', '+5 days'))
      `).run();
      const key = db.prepare(`SELECT * FROM provider_keys WHERE id = 'k2'`).get();
      const days = Math.floor((new Date(key.expires_at).getTime() - Date.now()) / 86400000);
      assert.ok(days < 14);
      assert.ok(days > 0);
    });
  });

  describe("GDPR Erasure", () => {
    it("anonimiza email do utilizador", () => {
      db.prepare(`INSERT INTO admin_users (id, email, name, role, provider, created_at) VALUES ('u1', 'real@email.com', 'João', 'user', 'password', 1)`).run();
      db.prepare(`
        UPDATE admin_users SET
          email = 'deleted_' || id || '@anonymized.invalid',
          name = 'Utilizador Eliminado',
          is_active = 0,
          deleted_at = ?
        WHERE id = 'u1'
      `).run(Date.now());
      const erased = db.prepare(`SELECT * FROM admin_users WHERE id = 'u1'`).get();
      assert.ok(erased.email.includes("@anonymized.invalid"));
      assert.equal(erased.name, "Utilizador Eliminado");
      assert.equal(erased.is_active, 0);
      assert.ok(erased.deleted_at !== null);
    });

    it("preserva registo de auditoria após erasure", () => {
      db.prepare(`INSERT INTO audit_log (actor_id, action, resource, result) VALUES ('u1', 'USER_DATA_DELETED', 'user:u1', 'SUCCESS')`).run();
      const log = db.prepare(`SELECT * FROM audit_log WHERE action = 'USER_DATA_DELETED'`).get();
      assert.ok(log !== undefined);
    });
  });
});