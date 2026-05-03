/**
 * Provider Key Store — Encrypted provider API keys in SQLite
 *
 * Manages encrypted provider API keys using envelope encryption.
 * Each key is encrypted with AES-256-GCM before storage.
 */

import { v4 as uuidv4 } from "uuid";
import { getDbInstance } from "./db/core";
import {
  encrypt,
  decrypt,
  createKeyHint,
  type EncryptedValue,
  MasterKeyNotConfiguredError,
} from "./crypto";

interface ProviderKeyRow {
  id: string;
  provider: string;
  encrypted_key: string;
  key_hint: string;
  created_at: number;
  updated_at: number;
}

function getDb() {
  return getDbInstance();
}

function ensureTableExists(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS provider_keys (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL UNIQUE,
      encrypted_key TEXT NOT NULL,
      key_hint TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);
}

export async function saveProviderKey(provider: string, plainKey: string): Promise<void> {
  ensureTableExists();

  const db = getDb();
  const now = Date.now();

  const encrypted = await encrypt(plainKey);
  const keyHint = createKeyHint(plainKey);

  const existing = db.prepare("SELECT id FROM provider_keys WHERE provider = ?").get(provider) as
    | { id: string }
    | undefined;

  if (existing) {
    db.prepare(
      `UPDATE provider_keys 
       SET encrypted_key = ?, key_hint = ?, updated_at = ? 
       WHERE provider = ?`
    ).run(JSON.stringify(encrypted), keyHint, now, provider);
  } else {
    db.prepare(
      `INSERT INTO provider_keys (id, provider, encrypted_key, key_hint, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(uuidv4(), provider, JSON.stringify(encrypted), keyHint, now, now);
  }
}

export async function getProviderKey(provider: string): Promise<string | null> {
  ensureTableExists();

  const db = getDb();
  const row = db
    .prepare("SELECT encrypted_key FROM provider_keys WHERE provider = ?")
    .get(provider) as { encrypted_key: string } | undefined;

  if (!row) return null;

  const encrypted: EncryptedValue = JSON.parse(row.encrypted_key);
  return decrypt(encrypted);
}

export async function listProviders(): Promise<
  Array<{ provider: string; key_hint: string; updated_at: number }>
> {
  ensureTableExists();

  const db = getDb();
  const rows = db
    .prepare("SELECT provider, key_hint, updated_at FROM provider_keys ORDER BY provider")
    .all() as Array<{ provider: string; key_hint: string; updated_at: number }>;

  return rows;
}

export async function deleteProviderKey(provider: string): Promise<boolean> {
  ensureTableExists();

  const db = getDb();
  const result = db.prepare("DELETE FROM provider_keys WHERE provider = ?").run(provider);
  return result.changes > 0;
}

export async function hasProviderKey(provider: string): Promise<boolean> {
  ensureTableExists();

  const db = getDb();
  const row = db.prepare("SELECT 1 FROM provider_keys WHERE provider = ?").get(provider);
  return !!row;
}

export async function getProviderKeyCount(): Promise<number> {
  ensureTableExists();

  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as count FROM provider_keys").get() as { count: number };
  return row.count;
}

export class ProviderKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderKeyError";
  }
}

export async function rotateProviderKey(provider: string, newKey: string): Promise<void> {
  await saveProviderKey(provider, newKey);
}
